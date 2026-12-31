using System;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.RegularExpressions;

/// Turns 16 kHz sound into Armenian text with NVIDIA's FastConformer model. It runs in this process with the
/// ONNX Runtime that Piper also uses (1.14.1). C# 5 has no wrapper for it, so its C interface is called directly.
internal sealed class Recognizer : IDisposable
{
    internal static readonly string[] ModelFiles =
    {
        "vocab.txt", "nemo80.onnx", "encoder-model.int8.onnx", "decoder_joint-model.int8.onnx"
    };

    private const int Blank = 1024;
    private const int StateSize = 640;
    private const int MaxTokensPerStep = 10;

    private readonly string[] vocabulary = new string[Blank + 1];
    private readonly IntPtr env;
    private readonly IntPtr options;
    private readonly IntPtr memory;
    private readonly IntPtr features;
    private readonly IntPtr encoder;
    private readonly IntPtr decoder;

    internal Recognizer(string runtimeFolder, string modelFolder)
    {
        foreach (string line in File.ReadAllLines(Path.Combine(modelFolder, "vocab.txt"), Encoding.UTF8))
        {
            int space = line.LastIndexOf(' ');
            if (space > 0)
            {
                vocabulary[int.Parse(line.Substring(space + 1))] = line.Substring(0, space).Replace('\u2581', ' ');
            }
        }
        api = LoadRuntime(Path.Combine(runtimeFolder, "onnxruntime.dll"));
        run = Function<RunSession>(9);
        createTensor = Function<CreateTensor>(49);
        getData = Function<GetPointer>(51);
        releaseValue = Function<Release>(96);

        Check(Function<CreateEnv>(3)(3, "ArmWriter", out env));
        Check(Function<Create>(10)(out options));
        Check(Function<SetInt>(24)(options, Math.Max(2, Math.Min(8, Environment.ProcessorCount / 2))));
        Check(Function<CreateMemory>(69)(0, 0, out memory));
        features = Open(Path.Combine(modelFolder, "nemo80.onnx"));
        encoder = Open(Path.Combine(modelFolder, "encoder-model.int8.onnx"));
        decoder = Open(Path.Combine(modelFolder, "decoder_joint-model.int8.onnx"));
    }

    internal string Recognize(short[] sound)
    {
        float[] wave = new float[sound.Length];
        for (int i = 0; i < wave.Length; i++)
        {
            wave[i] = sound[i] / 32768f;
        }
        IntPtr[] mel = null;
        IntPtr[] encoded = null;
        try
        {
            mel = Run(features, new[] { "waveforms", "waveforms_lens" }, new[] { "features", "features_lens" },
                new Input(wave, 1, wave.Length), new Input(new long[] { wave.Length }, 1));
            encoded = Run(encoder, new[] { "audio_signal", "length" }, new[] { "outputs", "encoded_lengths" }, mel);
            long[] shape = Shape(encoded[0]);
            int size = (int)shape[1];
            int steps = (int)shape[2];
            int length = (int)Marshal.ReadInt64(Data(encoded[1]));
            float[] all = new float[size * steps];
            Marshal.Copy(Data(encoded[0]), all, 0, all.Length);
            return Clean(Decode(all, size, steps, Math.Min(length, steps)));
        }
        finally
        {
            Free(mel);
            Free(encoded);
        }
    }

    /// Greedy transducer search: at every step the model gives letters until it gives a blank.
    private string Decode(float[] all, int size, int steps, int length)
    {
        StringBuilder text = new StringBuilder();
        float[] frame = new float[size];
        float[] state1 = new float[StateSize];
        float[] state2 = new float[StateSize];
        float[] scores = new float[Blank + 1];
        int[] target = { Blank };
        string[] inputs = { "encoder_outputs", "targets", "target_length", "input_states_1", "input_states_2" };
        string[] outputs = { "outputs", "output_states_1", "output_states_2" };
        for (int step = 0; step < length; step++)
        {
            for (int i = 0; i < size; i++)
            {
                frame[i] = all[i * steps + step];
            }
            for (int n = 0; n < MaxTokensPerStep; n++)
            {
                IntPtr[] result = Run(decoder, inputs, outputs, new Input(frame, 1, size, 1), new Input(target, 1, 1),
                    new Input(new[] { 1 }, 1), new Input(state1, 1, 1, StateSize), new Input(state2, 1, 1, StateSize));
                try
                {
                    Marshal.Copy(Data(result[0]), scores, 0, scores.Length);
                    int best = Largest(scores);
                    if (best == Blank)
                    {
                        break;
                    }
                    text.Append(vocabulary[best]);
                    target[0] = best;
                    Marshal.Copy(Data(result[1]), state1, 0, StateSize);
                    Marshal.Copy(Data(result[2]), state2, 0, StateSize);
                }
                finally
                {
                    Free(result);
                }
            }
        }
        return text.ToString();
    }

    private static int Largest(float[] scores)
    {
        int best = 0;
        for (int i = 1; i < scores.Length; i++)
        {
            if (scores[i] > scores[best])
            {
                best = i;
            }
        }
        return best;
    }

    private static string Clean(string text)
    {
        text = Regex.Replace(text, @"\s+", " ").Trim();
        return Regex.Replace(text, @"\s([,.:;!?։՝՞՜»)])", "$1");
    }

    public void Dispose()
    {
        foreach (IntPtr session in new[] { decoder, encoder, features })
        {
            Function<Release>(95)(session);
        }
        Function<Release>(94)(memory);
        Function<Release>(100)(options);
        Function<Release>(92)(env);
    }

    /* ONNX Runtime. The numbers are positions in its OrtApi table, which only ever grows at the end. */

    private const uint SearchNextToTheLibrary = 8;
    private const int ApiVersion = 14;

    private readonly IntPtr api;
    private readonly RunSession run;
    private readonly CreateTensor createTensor;
    private readonly GetPointer getData;
    private readonly Release releaseValue;

    private struct Input
    {
        internal readonly Array Values;
        internal readonly long[] Shape;

        internal Input(Array values, params long[] shape)
        {
            Values = values;
            Shape = shape;
        }
    }

    private static IntPtr LoadRuntime(string path)
    {
        IntPtr library = LoadLibraryEx(path, IntPtr.Zero, SearchNextToTheLibrary);
        if (library == IntPtr.Zero)
        {
            throw new InvalidOperationException("onnxruntime.dll could not be loaded (error " + Marshal.GetLastWin32Error() + ").");
        }
        IntPtr start = GetProcAddress(library, "OrtGetApiBase");
        IntPtr apiBase = ((GetApiBase)Marshal.GetDelegateForFunctionPointer(start, typeof(GetApiBase)))();
        GetApi getApi = (GetApi)Marshal.GetDelegateForFunctionPointer(Marshal.ReadIntPtr(apiBase), typeof(GetApi));
        IntPtr table = getApi(ApiVersion);
        if (table == IntPtr.Zero)
        {
            throw new InvalidOperationException("This onnxruntime.dll is too old.");
        }
        return table;
    }

    private T Function<T>(int index) where T : class
    {
        IntPtr function = Marshal.ReadIntPtr(api, index * IntPtr.Size);
        return (T)(object)Marshal.GetDelegateForFunctionPointer(function, typeof(T));
    }

    private void Check(IntPtr status)
    {
        if (status == IntPtr.Zero)
        {
            return;
        }
        string message = Marshal.PtrToStringAnsi(Function<GetMessage>(2)(status));
        Function<Release>(93)(status);
        throw new InvalidOperationException("ONNX Runtime: " + message);
    }

    private IntPtr Open(string path)
    {
        IntPtr session;
        Check(Function<CreateSession>(7)(env, path, options, out session));
        return session;
    }

    private IntPtr Data(IntPtr value)
    {
        IntPtr data;
        Check(getData(value, out data));
        return data;
    }

    private long[] Shape(IntPtr value)
    {
        IntPtr info;
        IntPtr count;
        Check(Function<GetPointer>(65)(value, out info));
        Check(Function<GetPointer>(61)(info, out count));
        long[] shape = new long[count.ToInt64()];
        Check(Function<GetDimensions>(62)(info, shape, count));
        Function<Release>(99)(info);
        return shape;
    }

    private void Free(IntPtr[] values)
    {
        if (values == null)
        {
            return;
        }
        foreach (IntPtr value in values)
        {
            if (value != IntPtr.Zero)
            {
                releaseValue(value);
            }
        }
    }

    private IntPtr[] Run(IntPtr session, string[] names, string[] outputs, params Input[] inputs)
    {
        IntPtr[] values = new IntPtr[inputs.Length];
        GCHandle[] pins = new GCHandle[inputs.Length];
        try
        {
            for (int i = 0; i < inputs.Length; i++)
            {
                Array array = inputs[i].Values;
                long[] shape = inputs[i].Shape;
                pins[i] = GCHandle.Alloc(array, GCHandleType.Pinned);
                int type = array is float[] ? 1 : array is int[] ? 6 : 7;
                Check(createTensor(memory, pins[i].AddrOfPinnedObject(), new IntPtr(Buffer.ByteLength(array)), shape,
                    new IntPtr(shape.Length), type, out values[i]));
            }
            return Run(session, names, outputs, values);
        }
        finally
        {
            Free(values);
            foreach (GCHandle pin in pins)
            {
                if (pin.IsAllocated)
                {
                    pin.Free();
                }
            }
        }
    }

    private IntPtr[] Run(IntPtr session, string[] names, string[] outputs, IntPtr[] values)
    {
        IntPtr[] result = new IntPtr[outputs.Length];
        Check(run(session, IntPtr.Zero, names, values, new IntPtr(values.Length), outputs, new IntPtr(outputs.Length), result));
        return result;
    }

    private delegate IntPtr GetApiBase();
    private delegate IntPtr GetApi(uint version);
    private delegate IntPtr GetMessage(IntPtr status);
    private delegate void Release(IntPtr item);
    private delegate IntPtr Create(out IntPtr item);
    private delegate IntPtr SetInt(IntPtr item, int value);
    private delegate IntPtr GetPointer(IntPtr item, out IntPtr result);
    private delegate IntPtr GetDimensions(IntPtr info, [Out] long[] shape, IntPtr count);
    private delegate IntPtr CreateMemory(int allocator, int kind, out IntPtr result);
    private delegate IntPtr CreateEnv(int level, [MarshalAs(UnmanagedType.LPStr)] string name, out IntPtr result);
    private delegate IntPtr CreateSession(IntPtr env, [MarshalAs(UnmanagedType.LPWStr)] string path, IntPtr options, out IntPtr result);
    private delegate IntPtr CreateTensor(
        IntPtr memory, IntPtr data, IntPtr bytes, long[] shape, IntPtr rank, int type, out IntPtr result);
    private delegate IntPtr RunSession(
        IntPtr session,
        IntPtr runOptions,
        [In, MarshalAs(UnmanagedType.LPArray, ArraySubType = UnmanagedType.LPStr)] string[] names,
        [In] IntPtr[] values,
        IntPtr count,
        [In, MarshalAs(UnmanagedType.LPArray, ArraySubType = UnmanagedType.LPStr)] string[] outputs,
        IntPtr outputCount,
        [In, Out] IntPtr[] results);

    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    private static extern IntPtr LoadLibraryEx(string path, IntPtr file, uint flags);
    [DllImport("kernel32.dll", CharSet = CharSet.Ansi)]
    private static extern IntPtr GetProcAddress(IntPtr library, string name);
}
