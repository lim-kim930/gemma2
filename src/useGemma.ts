import { useCallback, useEffect, useRef, useState } from 'react';
import type { MachineSpec, ModelProgress } from './core/types';
import type { SketchDocument } from './core/document/parts';
import type { AppearancePlan } from './core/appearance/proposals';
import { gemmaBridge } from './core/llm/modelBridge';

export function useGemma(
  onResult: (spec: MachineSpec, seconds: number) => void,
  onAppearanceResult?: (plan: AppearancePlan, seconds: number) => void
) {
  const [state, setState] = useState<ModelProgress>(gemmaBridge.state);
  const [loaded, setLoaded] = useState(gemmaBridge.loaded);
  const [output, setOutput] = useState(gemmaBridge.latestOutput);
  const [gpu, setGpu] = useState(gemmaBridge.gpu);

  const onResultRef = useRef(onResult);
  onResultRef.current = onResult;
  const onAppearanceRef = useRef(onAppearanceResult);
  onAppearanceRef.current = onAppearanceResult;

  useEffect(() => {
    setGpu(gemmaBridge.gpu);
    const unsubscribe = gemmaBridge.subscribe({
      onProgress: (p) => setState(p),
      onLoaded: (l) => setLoaded(l),
      onToken: (t) => setOutput(t),
      onResult: (spec, sec) => onResultRef.current(spec, sec),
      onAppearanceResult: (plan, sec) => onAppearanceRef.current?.(plan, sec),
      onError: (err) => setState({ status: 'error', message: err.message || 'Worker 错误' }),
    });
    return unsubscribe;
  }, []);

  const load = useCallback((file?: File) => {
    setOutput('');
    gemmaBridge.load(file);
  }, []);

  const generate = useCallback((prompt: string, base: MachineSpec) => {
    setOutput('');
    gemmaBridge.generateMachine(prompt, base);
  }, []);

  const unload = useCallback(() => {
    gemmaBridge.unload();
  }, []);

  const interpretAppearance = useCallback((prompt: string, document: SketchDocument) => {
    setOutput('');
    gemmaBridge.interpretAppearance(prompt, document);
  }, []);

  const cancel = useCallback(() => {
    gemmaBridge.cancel();
  }, []);

  return { state, loaded, output, gpu, load, generate, unload, cancel, interpretAppearance };
}
