import {
  decodeYoloOutput,
  detectionsToTiles,
  pixelsToInputTensor,
  type Tile,
} from '@/lib/domino-detector';
import { DOMINO_MODEL_SOURCE } from '@/lib/domino-model';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import {
  loadTensorflowModel,
  type TensorflowModel,
} from 'react-native-fast-tflite';
import type { Photo } from 'react-native-vision-camera';

type DetectorState =
  | { status: 'missing' }
  | { status: 'loading' }
  | { status: 'error'; error: Error }
  | { status: 'ready'; model: TensorflowModel };

/**
 * Loads the TFLite model once and exposes `detect(photo)`, which runs the
 * whole pipeline on the phone: photo -> square crop -> resize -> tensor ->
 * model -> tiles. No network is used.
 */
export function useDominoDetector() {
  const [state, setState] = useState<DetectorState>(() =>
    DOMINO_MODEL_SOURCE === null
      ? { status: 'missing' }
      : { status: 'loading' },
  );

  useEffect(() => {
    if (DOMINO_MODEL_SOURCE === null) return;
    let cancelled = false;
    // GPU delegate when available; TFLite falls back to CPU otherwise.
    const delegates = Platform.OS === 'ios' ? (['core-ml'] as const) : [];
    loadTensorflowModel(DOMINO_MODEL_SOURCE, [...delegates])
      .catch(() => loadTensorflowModel(DOMINO_MODEL_SOURCE!, []))
      .then((model) => {
        if (!cancelled) setState({ status: 'ready', model });
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setState({
            status: 'error',
            error: error instanceof Error ? error : new Error(String(error)),
          });
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const detect = async (photo: Photo): Promise<Tile[]> => {
    if (state.status !== 'ready') throw new Error('Model not ready');
    const { model } = state;
    const input = model.inputs[0];
    // Ultralytics TFLite: [1, H, W, 3]
    const size = input.shape[1];
    const dataType = input.dataType === 'uint8' ? 'uint8' : 'float32';

    // Applies the photo's orientation, so "up" matches what the user saw.
    const image = await photo.toImageAsync();
    // Center square crop: the screen shows a square guide over the preview.
    const side = Math.min(image.width, image.height);
    const left = Math.floor((image.width - side) / 2);
    const top = Math.floor((image.height - side) / 2);
    const square = await image.cropAsync(left, top, left + side, top + side);
    const resized = await square.resizeAsync(size, size);
    const pixels = await resized.toRawPixelDataAsync();

    const tensor = pixelsToInputTensor(
      pixels.buffer,
      pixels.width,
      pixels.height,
      pixels.pixelFormat,
      dataType,
    );
    const [output] = await model.run([tensor]);
    const detections = decodeYoloOutput(
      new Float32Array(output),
      model.outputs[0].shape,
      { inputSize: size },
    );
    return detectionsToTiles(detections);
  };

  return { state, detect };
}
