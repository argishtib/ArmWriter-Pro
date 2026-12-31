using System;
using System.Collections.Generic;
using System.IO;
using System.Runtime.InteropServices;
using System.Threading;

/// A piece of speech between two pauses. Joined means that it was cut without a pause, because it was long.
internal sealed class Piece
{
    internal short[] Sound;
    internal bool Joined;
}

/// Records 16 kHz mono sound from the default microphone and cuts it at pauses. The sound stays in memory.
internal sealed class Recorder
{
    internal const int Rate = 16000;
    private const int FrameMilliseconds = 50;
    private const int FrameSamples = Rate / 1000 * FrameMilliseconds;
    private const int FrameBytes = FrameSamples * 2;
    private const int PauseFrames = 16;
    private const int LongestFrames = 400;
    private const int SearchFrames = 100;
    private const int FramesBefore = 8;
    private const int Done = 1;

    private readonly Action<Piece> cut;
    private readonly List<short[]> frames = new List<short[]>();
    private readonly List<double> levels = new List<double>();
    private volatile bool stop;
    private volatile int loudest;
    private volatile int framesSinceVoice;
    private volatile int lastSound;
    private bool speaking;
    private bool joinsPrevious;
    private int silence;
    private int voiced;
    private double floor = 200;
    private Thread thread;

    internal Recorder(Action<Piece> cut)
    {
        this.cut = cut;
    }

    /// Stays near zero if Windows blocks the microphone.
    internal int Loudest
    {
        get { return loudest; }
    }

    internal int MillisecondsSinceVoice
    {
        get { return framesSinceVoice * FrameMilliseconds; }
    }

    /// Grows if the microphone was unplugged. Silence is sound too.
    internal int MillisecondsSinceSound
    {
        get { return Environment.TickCount - lastSound; }
    }

    /// Returns 0, or the waveIn error.
    internal int Start()
    {
        string sound = Environment.GetEnvironmentVariable("ARMWRITER_VOICE_SOUND");
        if (!string.IsNullOrEmpty(sound))
        {
            Run(delegate() { Play(sound); });
            return 0;
        }
        WaveFormat format = new WaveFormat();
        format.Tag = 1;
        format.Channels = 1;
        format.Rate = Rate;
        format.BytesPerSecond = Rate * 2;
        format.BlockAlign = 2;
        format.Bits = 16;
        AutoResetEvent ready = new AutoResetEvent(false);
        IntPtr device;
        int error = waveInOpen(out device, new IntPtr(-1), ref format, ready.SafeWaitHandle.DangerousGetHandle(), IntPtr.Zero, 0x50000);
        if (error != 0)
        {
            return error;
        }
        Run(delegate() { Record(device, ready); });
        return 0;
    }

    /// Ends the recording and hands over the last piece.
    internal void Stop()
    {
        stop = true;
        if (thread != null)
        {
            thread.Join(3000);
        }
    }

    private void Run(ThreadStart work)
    {
        lastSound = Environment.TickCount;
        thread = new Thread(work);
        thread.IsBackground = true;
        thread.Start();
    }

    /// For scripts/test-helper.mjs: a sound file, and then silence, instead of the microphone. Faster than real time.
    private void Play(string path)
    {
        byte[] file = File.ReadAllBytes(path);
        for (int at = 44; !stop; at += FrameBytes)
        {
            short[] frame = new short[FrameSamples];
            if (at + FrameBytes <= file.Length)
            {
                Buffer.BlockCopy(file, at, frame, 0, FrameBytes);
            }
            Add(frame);
            Thread.Sleep(5);
        }
        CutLast();
    }

    private void CutLast()
    {
        if (speaking)
        {
            Cut(frames.Count, false);
        }
    }

    private void Record(IntPtr device, AutoResetEvent ready)
    {
        int size = Marshal.SizeOf(typeof(WaveHeader));
        int flags = (int)Marshal.OffsetOf(typeof(WaveHeader), "Flags");
        IntPtr[] headers = new IntPtr[10];
        IntPtr[] buffers = new IntPtr[headers.Length];
        for (int i = 0; i < headers.Length; i++)
        {
            buffers[i] = Marshal.AllocHGlobal(FrameBytes);
            headers[i] = Marshal.AllocHGlobal(size);
            WaveHeader header = new WaveHeader();
            header.Data = buffers[i];
            header.Length = FrameBytes;
            Marshal.StructureToPtr(header, headers[i], false);
            waveInPrepareHeader(device, headers[i], size);
            waveInAddBuffer(device, headers[i], size);
        }
        waveInStart(device);
        int at = 0;
        while (!stop)
        {
            ready.WaitOne(200);
            while ((Marshal.ReadInt32(headers[at], flags) & Done) != 0)
            {
                short[] frame = new short[FrameSamples];
                Marshal.Copy(buffers[at], frame, 0, FrameSamples);
                waveInAddBuffer(device, headers[at], size);
                at = (at + 1) % headers.Length;
                Add(frame);
            }
        }
        CutLast();
        waveInReset(device);
        for (int i = 0; i < headers.Length; i++)
        {
            waveInUnprepareHeader(device, headers[i], size);
            Marshal.FreeHGlobal(headers[i]);
            Marshal.FreeHGlobal(buffers[i]);
        }
        waveInClose(device);
    }

    /// Speech is clearly louder than the quietest sound of the last seconds.
    private void Add(short[] frame)
    {
        double sum = 0;
        foreach (short sample in frame)
        {
            sum += (double)sample * sample;
        }
        double loudness = Math.Sqrt(sum / frame.Length);
        loudest = Math.Max(loudest, (int)loudness);
        framesSinceVoice++;
        lastSound = Environment.TickCount;
        floor = loudness < floor ? Math.Max(15, loudness) : floor * 1.002;
        bool voice = loudness > Math.Max(floor * 3, 90);
        frames.Add(frame);
        levels.Add(loudness);

        if (!speaking)
        {
            voiced = voice ? voiced + 1 : 0;
            if (voiced >= 2)
            {
                speaking = true;
                silence = 0;
                framesSinceVoice = 0;
            }
            else if (frames.Count > FramesBefore)
            {
                frames.RemoveAt(0);
                levels.RemoveAt(0);
            }
            return;
        }
        if (voice)
        {
            silence = 0;
            voiced++;
            framesSinceVoice = 0;
        }
        else
        {
            silence++;
        }
        if (silence >= PauseFrames)
        {
            Cut(frames.Count, false);
        }
        else if (frames.Count >= LongestFrames)
        {
            int quietest = frames.Count - SearchFrames;
            for (int i = quietest; i < frames.Count - 2; i++)
            {
                if (levels[i] < levels[quietest])
                {
                    quietest = i;
                }
            }
            Cut(quietest, true);
        }
    }

    private void Cut(int count, bool joined)
    {
        short[] sound = new short[count * FrameSamples];
        for (int i = 0; i < count; i++)
        {
            Array.Copy(frames[i], 0, sound, i * FrameSamples, FrameSamples);
        }
        frames.RemoveRange(0, count);
        levels.RemoveRange(0, count);
        // A click or a cough is shorter than a word.
        bool enough = voiced >= 4 || joinsPrevious;
        speaking = joined;
        joinsPrevious = joined;
        voiced = 0;
        silence = 0;
        if (enough)
        {
            Piece piece = new Piece();
            piece.Sound = sound;
            piece.Joined = joined;
            cut(piece);
        }
    }

    [StructLayout(LayoutKind.Sequential, Pack = 1)]
    private struct WaveFormat
    {
        internal ushort Tag;
        internal ushort Channels;
        internal uint Rate;
        internal uint BytesPerSecond;
        internal ushort BlockAlign;
        internal ushort Bits;
        internal ushort Extra;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct WaveHeader
    {
        internal IntPtr Data;
        internal uint Length;
        internal uint Recorded;
        internal IntPtr User;
        internal uint Flags;
        internal uint Loops;
        internal IntPtr Next;
        internal IntPtr Reserved;
    }

    [DllImport("winmm.dll")]
    private static extern int waveInOpen(out IntPtr device, IntPtr id, ref WaveFormat format, IntPtr callback, IntPtr instance, uint flags);
    [DllImport("winmm.dll")]
    private static extern int waveInPrepareHeader(IntPtr device, IntPtr header, int size);
    [DllImport("winmm.dll")]
    private static extern int waveInUnprepareHeader(IntPtr device, IntPtr header, int size);
    [DllImport("winmm.dll")]
    private static extern int waveInAddBuffer(IntPtr device, IntPtr header, int size);
    [DllImport("winmm.dll")]
    private static extern int waveInStart(IntPtr device);
    [DllImport("winmm.dll")]
    private static extern int waveInReset(IntPtr device);
    [DllImport("winmm.dll")]
    private static extern int waveInClose(IntPtr device);
}
