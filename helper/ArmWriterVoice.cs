using System;
using System.Diagnostics;
using System.IO;
using System.Media;
using System.Text;
using System.Threading;
using System.Windows.Forms;

/// Reads the Armenian text that the ArmWriter Pro pane put on the clipboard.
/// It accepts only the fixed commands below. Compiled with the .NET Framework compiler, so C# 5 only.
internal static class ArmWriterVoice
{
    private const string Protocol = "armwriter-voice:";
    private const string Model = "hy_AM-gor-medium.onnx";
    private const string AudioFolder = "audio";
    private const int PassagesAhead = 2;
    private const int PollMilliseconds = 50;

    private static readonly string[] Commands = { "speak", "speak-slow", "speak-fast", "stop" };

    [STAThread]
    private static int Main(string[] args)
    {
        try
        {
            if (args.Length > 0 && string.Equals(args[0], "--parse", StringComparison.OrdinalIgnoreCase))
            {
                string parsed = args.Length == 2 ? ParseVoiceProtocol(args[1]) : null;
                if (parsed == null)
                {
                    return 1;
                }
                Console.WriteLine(parsed);
                return 0;
            }

            string command = args.Length == 1 ? ParseVoiceProtocol(args[0]) : null;
            if (command == null)
            {
                return 1;
            }
            return command == "stop" ? Stop() : Speak(command);
        }
        catch (Exception error)
        {
            WriteLog(error.ToString());
            return 1;
        }
    }

    internal static string ParseVoiceProtocol(string raw)
    {
        if (string.IsNullOrEmpty(raw))
        {
            return null;
        }
        string value = raw.Trim();
        if (value.Length >= 2 && value[0] == '"' && value[value.Length - 1] == '"')
        {
            value = value.Substring(1, value.Length - 2).Trim();
        }
        if (!value.StartsWith(Protocol, StringComparison.OrdinalIgnoreCase))
        {
            return null;
        }
        value = value.Substring(Protocol.Length);
        if (value.StartsWith("//", StringComparison.Ordinal))
        {
            value = value.Substring(2);
        }
        if (value.EndsWith("/", StringComparison.Ordinal))
        {
            value = value.Substring(0, value.Length - 1);
        }
        foreach (string command in Commands)
        {
            if (string.Equals(value, command, StringComparison.OrdinalIgnoreCase))
            {
                return command;
            }
        }
        return null;
    }

    /* Requests. Every command writes a new ticket, and a reading goes on only while its own ticket
       is the latest one. So the newest click always wins, and Stop also works during preparation. */

    private static int Stop()
    {
        TakeTicket();
        // Setup and the uninstaller wait for this, so that no file is in use when they go on.
        using (Mutex mutex = SpeakingMutex())
        {
            if (Acquire(mutex, 3000))
            {
                mutex.ReleaseMutex();
            }
        }
        return 0;
    }

    private static int Speak(string command)
    {
        string ticket = TakeTicket();
        string text = TakeClipboardText();
        if (text == null)
        {
            WriteLog("No Armenian text was on the clipboard.");
            return 1;
        }
        string[] passages = text.Replace("\r\n", "\n").Split(new[] { "\n\n" }, StringSplitOptions.RemoveEmptyEntries);
        using (Mutex mutex = SpeakingMutex())
        {
            if (!Acquire(mutex, 5000))
            {
                WriteLog("An earlier reading did not stop.");
                return 1;
            }
            try
            {
                return Read(passages, command, ticket) ? 0 : 1;
            }
            finally
            {
                mutex.ReleaseMutex();
            }
        }
    }

    private static Mutex SpeakingMutex()
    {
        return new Mutex(false, "Local\\ArmWriterVoice.Speaking");
    }

    private static bool Acquire(Mutex mutex, int milliseconds)
    {
        try
        {
            return mutex.WaitOne(milliseconds);
        }
        catch (AbandonedMutexException)
        {
            return true;
        }
    }

    private static string TakeTicket()
    {
        string ticket = Guid.NewGuid().ToString("N");
        Directory.CreateDirectory(WorkDir());
        for (int attempt = 0; ; attempt++)
        {
            try
            {
                File.WriteAllText(TicketPath(), ticket);
                return ticket;
            }
            catch (IOException)
            {
                if (attempt == 20)
                {
                    throw;
                }
                Thread.Sleep(10);
            }
        }
    }

    private static bool IsLatest(string ticket)
    {
        try
        {
            using (FileStream file = new FileStream(TicketPath(), FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete))
            using (StreamReader reader = new StreamReader(file))
            {
                string latest = reader.ReadToEnd();
                // An empty file is being written at this moment. The next check sees the new ticket.
                return latest.Length == 0 || latest == ticket;
            }
        }
        catch (FileNotFoundException)
        {
            return false;
        }
        catch (DirectoryNotFoundException)
        {
            return false;
        }
        catch (IOException)
        {
            return true;
        }
    }

    /* Reading */

    private static bool Read(string[] passages, string command, string ticket)
    {
        string root = AppDomain.CurrentDomain.BaseDirectory;
        string audio = Path.Combine(root, AudioFolder);
        if (!File.Exists(Path.Combine(root, "piper", "piper.exe")) || !File.Exists(Path.Combine(root, Model)))
        {
            WriteLog("The Armenian voice files are missing.");
            return false;
        }
        DeleteFolder(audio);
        Directory.CreateDirectory(audio);
        try
        {
            using (Synthesizer piper = new Synthesizer(root, command))
            {
                int sent = 0;
                for (int i = 0; i < passages.Length; i++)
                {
                    while (sent < passages.Length && sent <= i + PassagesAhead)
                    {
                        piper.Send(passages[sent], AudioFolder + "/" + sent + ".wav");
                        Trace("sent " + sent);
                        sent++;
                    }
                    while (!piper.WaitFor(i + 1, PollMilliseconds))
                    {
                        if (!IsLatest(ticket))
                        {
                            Trace("stopped during preparation");
                            return true;
                        }
                        if (piper.Ended)
                        {
                            WriteLog("Piper could not speak a passage.");
                            return false;
                        }
                    }
                    string wav = Path.Combine(audio, i + ".wav");
                    Trace("play " + i);
                    if (!Play(wav, ticket))
                    {
                        Trace("stopped during playback");
                        return true;
                    }
                    Trace("played " + i);
                    DeleteFile(wav);
                }
            }
            return true;
        }
        finally
        {
            DeleteFolder(audio);
        }
    }

    /// Plays one file. Returns false if a newer command ended it.
    private static bool Play(string wav, string ticket)
    {
        using (SoundPlayer player = new SoundPlayer(wav))
        using (ManualResetEvent done = new ManualResetEvent(false))
        {
            Exception failure = null;
            Thread thread = new Thread(delegate()
            {
                try
                {
                    player.PlaySync();
                }
                catch (Exception error)
                {
                    failure = error;
                }
                done.Set();
            });
            thread.IsBackground = true;
            thread.Start();
            bool finished = true;
            while (!done.WaitOne(PollMilliseconds))
            {
                if (!IsLatest(ticket))
                {
                    finished = false;
                    player.Stop();
                    break;
                }
            }
            thread.Join(1000);
            if (failure != null)
            {
                throw new InvalidOperationException("The sound could not be played.", failure);
            }
            return finished && IsLatest(ticket);
        }
    }

    /// One Piper process for the whole reading, so the voice is loaded once.
    private sealed class Synthesizer : IDisposable
    {
        private readonly Process process;
        private readonly AutoResetEvent changed = new AutoResetEvent(false);
        private volatile int finished;
        private volatile bool ended;

        internal Synthesizer(string root, string command)
        {
            // Piper cannot open paths with letters outside the Windows code page, such as an Armenian
            // user name. So it runs in the voice folder and gets relative paths only.
            ProcessStartInfo start = new ProcessStartInfo();
            start.FileName = Path.Combine(root, "piper", "piper.exe");
            start.WorkingDirectory = root;
            start.Arguments = "--model " + Model + " --espeak_data piper/espeak-ng-data --output_dir " + AudioFolder +
                " --json-input --quiet " + Tempo(command);
            start.UseShellExecute = false;
            start.CreateNoWindow = true;
            start.RedirectStandardInput = true;
            start.RedirectStandardOutput = true;
            start.RedirectStandardError = true;
            process = new Process();
            process.StartInfo = start;
            process.ErrorDataReceived += delegate(object sender, DataReceivedEventArgs line)
            {
                if (!string.IsNullOrEmpty(line.Data))
                {
                    WriteLog("Piper: " + line.Data);
                }
            };
            process.Start();
            process.BeginErrorReadLine();
            Thread reader = new Thread(CountFinished);
            reader.IsBackground = true;
            reader.Start();
        }

        internal bool Ended
        {
            get { return ended; }
        }

        internal void Send(string text, string file)
        {
            byte[] line = new UTF8Encoding(false).GetBytes("{\"text\":" + Quote(text) + ",\"output_file\":" + Quote(file) + "}\n");
            process.StandardInput.BaseStream.Write(line, 0, line.Length);
            process.StandardInput.BaseStream.Flush();
        }

        /// True when at least this many passages are ready to play.
        internal bool WaitFor(int count, int milliseconds)
        {
            if (finished < count)
            {
                changed.WaitOne(milliseconds);
            }
            return finished >= count;
        }

        /// Piper prints the name of each file after it is written.
        private void CountFinished()
        {
            try
            {
                while (process.StandardOutput.ReadLine() != null)
                {
                    finished = finished + 1;
                    changed.Set();
                }
            }
            catch (Exception)
            {
                // The process was ended by Stop.
            }
            ended = true;
        }

        public void Dispose()
        {
            try
            {
                if (!process.HasExited)
                {
                    process.Kill();
                    process.WaitForExit(2000);
                }
            }
            catch (Exception)
            {
                // It ended by itself in the meantime.
            }
        }

        private static string Tempo(string command)
        {
            switch (command)
            {
                case "speak-slow":
                    return "--length_scale 1.25 --sentence_silence 0.5";
                case "speak-fast":
                    return "--length_scale 0.8 --sentence_silence 0.25";
                default:
                    return "--length_scale 1.0 --sentence_silence 0.35";
            }
        }

        private static string Quote(string text)
        {
            StringBuilder json = new StringBuilder("\"");
            foreach (char ch in text)
            {
                if (ch == '"' || ch == '\\')
                {
                    json.Append('\\').Append(ch);
                }
                else if (ch < ' ')
                {
                    json.Append(' ');
                }
                else
                {
                    json.Append(ch);
                }
            }
            return json.Append('"').ToString();
        }
    }

    /* Clipboard. The pane has already replaced what the user had copied, so that cannot be put back.
       The text to read is removed again, so it does not stay there. */

    private static string TakeClipboardText()
    {
        for (int i = 0; i < 20; i++)
        {
            string text = ReadClipboard();
            if (HasArmenian(text))
            {
                try
                {
                    Clipboard.Clear();
                }
                catch (Exception)
                {
                    // Another program is using the clipboard. Reading can go on.
                }
                return text;
            }
            Thread.Sleep(PollMilliseconds);
        }
        return null;
    }

    private static string ReadClipboard()
    {
        try
        {
            return Clipboard.ContainsText() ? Clipboard.GetText() : "";
        }
        catch (Exception)
        {
            return "";
        }
    }

    private static bool HasArmenian(string text)
    {
        foreach (char ch in text)
        {
            if ((ch >= '\u0531' && ch <= '\u0556') || (ch >= '\u0561' && ch <= '\u0587'))
            {
                return true;
            }
        }
        return false;
    }

    /* Files */

    private static string WorkDir()
    {
        return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "ArmWriter Pro", "voice");
    }

    private static string TicketPath()
    {
        return Path.Combine(WorkDir(), "latest.txt");
    }

    private static void DeleteFile(string path)
    {
        try
        {
            File.Delete(path);
        }
        catch (Exception)
        {
            // It is deleted with the folder at the end.
        }
    }

    private static void DeleteFolder(string path)
    {
        for (int i = 0; i < 10 && Directory.Exists(path); i++)
        {
            try
            {
                Directory.Delete(path, true);
                return;
            }
            catch (Exception)
            {
                Thread.Sleep(PollMilliseconds);
            }
        }
    }

    /// Timing lines for scripts/test-helper.mjs. They never contain the text.
    private static void Trace(string message)
    {
        if (Environment.GetEnvironmentVariable("ARMWRITER_VOICE_TRACE") == "1")
        {
            WriteLog("trace " + Environment.TickCount + " " + Process.GetCurrentProcess().Id + " " + message);
        }
    }

    private static void WriteLog(string message)
    {
        try
        {
            Directory.CreateDirectory(WorkDir());
            string path = Path.Combine(WorkDir(), "voice.log");
            if (File.Exists(path) && new FileInfo(path).Length > 200000)
            {
                File.Delete(path);
            }
            File.AppendAllText(path, DateTime.Now.ToString("s") + " " + message + Environment.NewLine);
        }
        catch (Exception)
        {
            // Reading does not depend on the log.
        }
    }
}
