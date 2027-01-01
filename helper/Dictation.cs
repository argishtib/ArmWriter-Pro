using System;
using System.Collections.Concurrent;
using System.Collections.Generic;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using System.Windows.Forms;

/// Dictation: writes what the user says at the cursor in Word. The sound is never saved.
internal static partial class ArmWriterVoice
{
    private const string DictationFolder = "dictation";
    private const int LongestSilence = 2 * 60 * 1000;
    /// A microphone that Windows blocks gives nothing but zeros. Some headsets do the same between words.
    private const int LongestZeros = 15 * 1000;
    private const int MicrophoneGone = 5 * 1000;
    private const int LongestRefusal = 3 * 1000;
    private const int LongestFinish = 10 * 1000;

    private sealed class Phrase
    {
        internal string Text;
        internal bool Joined;
    }

    /// The reason why dictation ended by itself. Main shows it, when other requests can already be answered.
    private static string problem;

    private static readonly Dictionary<string, string[]> Problems = new Dictionary<string, string[]>
    {
        { "missing", new[] {
            "Armenian dictation is not installed on this computer. Run ArmWriter Pro Setup again and choose Armenian dictation.",
            "Հայերեն թելադրությունը տեղադրված չէ այս համակարգչում։ Նորից գործարկեք ArmWriter Pro-ի տեղադրիչը և ընտրեք հայերեն թելադրությունը։" } },
        { "microphone", new[] {
            "No sound comes from the microphone. Check that it is connected and switched on, and that desktop apps may use it in the Windows privacy settings under Microphone.",
            "Խոսափողից ձայն չի գալիս։ Ստուգեք՝ արդյոք այն միացված է, և արդյոք Windows-ի գաղտնիության կարգավորումներում ծրագրերին թույլատրված է օգտվել խոսափողից։" } },
        { "word", new[] {
            "Word did not take the dictated text. Open a document that can be edited and put the cursor in the text.",
            "Word-ը չընդունեց թելադրված տեքստը։ Բացեք խմբագրվող փաստաթուղթ և կուրսորը դրեք տեքստի մեջ։" } },
        { "word-copied", new[] {
            "Word did not take the dictated text. The last words are on the clipboard, so you can paste them.",
            "Word-ը չընդունեց թելադրված տեքստը։ Վերջին բառերը սեղմատախտակում են, կարող եք տեղադրել դրանք։" } },
        { "failed", new[] {
            "Dictation stopped because of an error.",
            "Թելադրությունն ընդհատվեց սխալի պատճառով։" } },
    };

    private static void SetProblem(Request request, string name)
    {
        Trace("problem " + name);
        problem = Problems[name][request.Language == "hy" ? 1 : 0];
    }

    private static void ShowProblem()
    {
        if (problem != null && Environment.GetEnvironmentVariable("ARMWRITER_VOICE_TRACE") != "1")
        {
            const MessageBoxOptions onTop = (MessageBoxOptions)0x40000;
            MessageBox.Show(problem, "ArmWriter Pro", MessageBoxButtons.OK, MessageBoxIcon.Warning, MessageBoxDefaultButton.Button1, onTop);
        }
    }

    private static bool Dictate(Request request)
    {
        problem = null;
        string root = AppDomain.CurrentDomain.BaseDirectory;
        string model = Path.Combine(root, DictationFolder);
        foreach (string name in Recognizer.ModelFiles)
        {
            if (!File.Exists(Path.Combine(model, name)))
            {
                SetProblem(request, "missing");
                return false;
            }
        }

        BlockingCollection<Piece> pieces = new BlockingCollection<Piece>();
        ConcurrentQueue<Phrase> phrases = new ConcurrentQueue<Phrase>();
        int heard = 0;
        Recorder recorder = new Recorder(delegate(Piece piece)
        {
            heard++;
            pieces.Add(piece);
        });
        int error = recorder.Start();
        if (error != 0)
        {
            WriteLog("The microphone could not be opened (waveIn error " + error + ").");
            SetProblem(request, "microphone");
            return false;
        }
        Trace("listening");

        // The model takes a second or more to load. The microphone is on already, so the first words are not lost.
        bool failed = false;
        Thread worker = new Thread(delegate()
        {
            try
            {
                using (Recognizer recognizer = new Recognizer(Path.Combine(root, "piper"), model))
                {
                    Trace("model ready");
                    foreach (Piece piece in pieces.GetConsumingEnumerable())
                    {
                        Phrase phrase = new Phrase();
                        phrase.Text = recognizer.Recognize(piece.Sound);
                        phrase.Joined = piece.Joined;
                        Trace("recognized " + piece.Sound.Length / (Recorder.Rate / 1000) + " ms");
                        phrases.Enqueue(phrase);
                    }
                }
            }
            catch (Exception exception)
            {
                WriteLog(exception.ToString());
                Volatile.Write(ref failed, true);
            }
        });
        worker.IsBackground = true;
        worker.Start();

        Typist typist = new Typist(request.Language == "hy" ? "ArmWriter Pro. լսում է" : "ArmWriter Pro: listening");
        typist.ShowState(true);
        bool ending = false;
        int endingSince = 0;
        while (true)
        {
            Phrase phrase;
            while (phrases.TryDequeue(out phrase))
            {
                typist.Add(phrase.Text, phrase.Joined);
            }
            typist.Type();

            if (!ending)
            {
                string reason = ReasonToEnd(request, recorder, typist, Volatile.Read(ref failed));
                if (reason != null)
                {
                    Trace("ending: " + reason);
                    recorder.Stop();
                    pieces.CompleteAdding();
                    ending = true;
                    endingSince = Environment.TickCount;
                }
            }
            else if (!Typist.WordIsOpen() || typist.RefusedFor > LongestRefusal)
            {
                break;
            }
            else if ((heard == 0 || !worker.IsAlive) && phrases.IsEmpty)
            {
                // Everything is recognized. Word may still be busy with something else.
                if (!typist.Waiting || Environment.TickCount - endingSince > LongestFinish)
                {
                    break;
                }
            }
            Thread.Sleep(PollMilliseconds);
        }
        typist.ShowState(false);

        // The next paste would put the request into the document. But it has to stay there if nothing was typed:
        // Norton first runs a new program in isolation, where it cannot reach Word, and then again for real.
        Request left = typist.Typed ? ParseRequest(ReadClipboard() ?? "") : null;
        if (left != null && left.Id == request.Id)
        {
            ClearClipboard();
        }
        if (Volatile.Read(ref failed))
        {
            SetProblem(request, "failed");
        }
        if (typist.Waiting && Typist.WordIsOpen())
        {
            SetProblem(request, next == null && typist.CopyWaiting() ? "word-copied" : "word");
        }
        return problem == null;
    }

    private static string ReasonToEnd(Request request, Recorder recorder, Typist typist, bool failed)
    {
        if (Interrupted(request))
        {
            return "stopped";
        }
        if (!Typist.WordIsOpen())
        {
            return "Word was closed";
        }
        if (failed)
        {
            return "error";
        }
        if (typist.RefusedFor > LongestRefusal)
        {
            return "Word refuses the text";
        }
        if (recorder.MillisecondsSinceSound > MicrophoneGone || (recorder.Loudest < 2 && recorder.MillisecondsSinceVoice > LongestZeros))
        {
            SetProblem(request, "microphone");
            return "no sound";
        }
        return recorder.MillisecondsSinceVoice > LongestSilence ? "silence" : null;
    }
}

/// Types at the cursor of the Word window that was used last. The cursor stays where the user puts it, also
/// between two phrases, and Word does not have to be in front.
internal sealed class Typist
{
    private const int CollapseEnd = 0;
    private const int Character = 1;
    private const int Armenian = 1067;
    private const uint NativeObjectModel = 0xFFFFFFF0;
    private const int RetryMilliseconds = 200;

    private readonly string listening;
    private readonly List<string> waiting = new List<string>();
    private bool continues;
    private bool shown;
    private bool statusBarOk = true;
    private int refusedSince;
    private int lastTry;

    internal Typist(string listening)
    {
        this.listening = listening;
    }

    /// True once Word has taken a phrase.
    internal bool Typed { get; private set; }

    internal bool Waiting
    {
        get { return waiting.Count > 0; }
    }

    /// How long Word has been refusing the text. Word being busy, for example with an open dialog, does not count.
    internal int RefusedFor
    {
        get { return refusedSince == 0 ? 0 : Environment.TickCount - refusedSince; }
    }

    /// The model writes every piece as a sentence of its own. A piece that was cut inside a sentence is joined again.
    internal void Add(string text, bool joined)
    {
        text = text.Replace("եւ", "և").Replace("Եւ", "Եվ");
        if (joined)
        {
            text = text.TrimEnd('։', ' ');
        }
        if (text.Length == 0)
        {
            return;
        }
        if (continues)
        {
            text = char.ToLower(text[0]) + text.Substring(1);
        }
        continues = joined;
        waiting.Add(text);
    }

    /// Tries to type the phrases that are waiting. The next call tries again if Word cannot take them now.
    internal void Type()
    {
        if ((waiting.Count == 0 && shown) || (lastTry != 0 && Environment.TickCount - lastTry < RetryMilliseconds))
        {
            return;
        }
        if (waiting.Count == 0)
        {
            // Word was busy when the dictation started.
            ShowState(true);
            lastTry = Environment.TickCount;
            return;
        }
        try
        {
            while (waiting.Count > 0)
            {
                TypeAtCursor(waiting[0]);
                waiting.RemoveAt(0);
                Typed = true;
                ArmWriterVoice.Trace("typed");
            }
            refusedSince = 0;
            lastTry = 0;
            ShowState(true);
        }
        catch (Exception error)
        {
            lastTry = Environment.TickCount;
            if (IsBusy(error))
            {
                refusedSince = 0;
            }
            else if (refusedSince == 0)
            {
                refusedSince = lastTry;
                ArmWriterVoice.WriteLog("Word did not take the text: " + error.Message);
            }
        }
        LetGoOfWord();
    }

    internal bool CopyWaiting()
    {
        try
        {
            Clipboard.SetText(string.Join(" ", waiting.ToArray()));
            return true;
        }
        catch (Exception)
        {
            return false;
        }
    }

    /// Word's status bar. Word itself writes there too, so this is written again after every phrase.
    internal void ShowState(bool on)
    {
        if (!statusBarOk)
        {
            return;
        }
        try
        {
            SetStatusBar(on ? listening : "");
            if (!shown)
            {
                ArmWriterVoice.Trace("state shown");
            }
            shown = true;
        }
        catch (Exception)
        {
            // Dictation does not depend on the status bar. Stop writing it if Word refuses.
            statusBarOk = false;
        }
        LetGoOfWord();
    }

    private static void SetStatusBar(string text)
    {
        object window = FindDocumentWindow();
        try
        {
            dynamic document = window;
            document.Application.StatusBar = text;
        }
        finally
        {
            Release(window);
        }
    }

    private static void TypeAtCursor(string text)
    {
        object window = FindDocumentWindow();
        object selection = null;
        object undo = null;
        try
        {
            dynamic document = window;
            selection = document.Selection;
            undo = document.Application.UndoRecord;
            dynamic caret = selection;
            dynamic record = undo;
            record.StartCustomRecord("ArmWriter Pro");
            try
            {
                // Selected text is kept. The new text comes after it, and in the same paragraph.
                if (caret.Start != caret.End && IsMark(LastCharacter(Before(caret))))
                {
                    caret.MoveEnd(Character, -1);
                }
                caret.Collapse(CollapseEnd);
                char before = LastCharacter(Before(caret));
                char after = FirstCharacter(After(caret));
                if (NeedsSpaceAfter(before))
                {
                    text = " " + text;
                }
                if (char.IsLetterOrDigit(after))
                {
                    text += " ";
                }
                // Word would otherwise check the text as English and underline every word.
                caret.LanguageID = Armenian;
                caret.TypeText(text);
            }
            finally
            {
                record.EndCustomRecord();
            }
        }
        finally
        {
            Release(undo);
            Release(selection);
            Release(window);
        }
    }

    private static void Release(object value)
    {
        if (value != null && Marshal.IsComObject(value))
        {
            Marshal.ReleaseComObject(value);
        }
    }

    private static string Before(dynamic selection)
    {
        object range = selection.Range;
        try
        {
            dynamic part = range;
            part.Collapse(CollapseEnd);
            part.MoveStart(Character, -1);
            return part.Text;
        }
        finally
        {
            Release(range);
        }
    }

    private static string After(dynamic selection)
    {
        object range = selection.Range;
        try
        {
            dynamic part = range;
            part.MoveEnd(Character, 1);
            return part.Text;
        }
        finally
        {
            Release(range);
        }
    }

    private static char LastCharacter(string text)
    {
        return string.IsNullOrEmpty(text) ? '\0' : text[text.Length - 1];
    }

    private static char FirstCharacter(string text)
    {
        return string.IsNullOrEmpty(text) ? '\0' : text[0];
    }

    /// The end of a paragraph or of a table cell.
    private static bool IsMark(char ch)
    {
        return ch == '\r' || ch == '\a';
    }

    private static bool NeedsSpaceAfter(char ch)
    {
        return !char.IsControl(ch) && !char.IsWhiteSpace(ch) && "«(“„[{-–/".IndexOf(ch) < 0;
    }

    private static bool IsBusy(Exception error)
    {
        COMException com = error as COMException;
        if (com == null)
        {
            return false;
        }
        uint code = (uint)com.ErrorCode;
        return code == 0x80010001 || code == 0x8001010A || code == 0x800AC472;
    }

    /// Word stays in memory after it is closed, as long as another program holds one of its objects.
    private static void LetGoOfWord()
    {
        GC.Collect();
        GC.WaitForPendingFinalizers();
    }

    /* Word's windows. Word registers itself for other programs only after it has lost the focus once, and
       then only one of several running Words. So the document is reached through its window. */

    internal static bool WordIsOpen()
    {
        return FindWordWindow() != IntPtr.Zero;
    }

    private static IntPtr FindWordWindow()
    {
        // scripts/test-helper.mjs opens a Word of its own, so that no test writes into the user's documents.
        uint only;
        uint.TryParse(Environment.GetEnvironmentVariable("ARMWRITER_VOICE_WORD"), out only);
        IntPtr found = IntPtr.Zero;
        // Windows lists the windows from front to back.
        EnumWindows(delegate(IntPtr window, IntPtr unused)
        {
            uint process;
            GetWindowThreadProcessId(window, out process);
            if (IsWindowVisible(window) && ClassOf(window) == "OpusApp" && (only == 0 || process == only))
            {
                found = window;
            }
            return found == IntPtr.Zero;
        }, IntPtr.Zero);
        return found;
    }

    private static object FindDocumentWindow()
    {
        IntPtr document = IntPtr.Zero;
        EnumChildWindows(FindWordWindow(), delegate(IntPtr child, IntPtr unused)
        {
            if (ClassOf(child) == "_WwG")
            {
                document = child;
            }
            return document == IntPtr.Zero;
        }, IntPtr.Zero);
        if (document == IntPtr.Zero)
        {
            throw new InvalidOperationException("No document is open.");
        }
        Guid dispatch = new Guid("00020400-0000-0000-C000-000000000046");
        object window;
        int error = AccessibleObjectFromWindow(document, NativeObjectModel, ref dispatch, out window);
        if (error != 0 || window == null)
        {
            Marshal.ThrowExceptionForHR(error);
            throw new InvalidOperationException("The document cannot be reached.");
        }
        return window;
    }

    private static string ClassOf(IntPtr window)
    {
        StringBuilder name = new StringBuilder(64);
        GetClassName(window, name, name.Capacity);
        return name.ToString();
    }

    private delegate bool WindowCallback(IntPtr window, IntPtr unused);

    [DllImport("user32.dll")]
    private static extern bool EnumWindows(WindowCallback callback, IntPtr unused);
    [DllImport("user32.dll")]
    private static extern bool EnumChildWindows(IntPtr parent, WindowCallback callback, IntPtr unused);
    [DllImport("user32.dll")]
    private static extern bool IsWindowVisible(IntPtr window);
    [DllImport("user32.dll")]
    private static extern uint GetWindowThreadProcessId(IntPtr window, out uint process);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    private static extern int GetClassName(IntPtr window, StringBuilder name, int length);
    [DllImport("oleacc.dll")]
    private static extern int AccessibleObjectFromWindow(
        IntPtr window, uint kind, ref Guid type, [MarshalAs(UnmanagedType.IDispatch)] out object result);
}
