import type { ModelSource } from 'react-native-fast-tflite';

/**
 * The on-device domino detector.
 *
 * After training (see training/README.md), copy the exported
 * `best_float32.tflite` to `assets/models/dominoes.tflite` and replace `null`
 * with: require('@/assets/models/dominoes.tflite')
 *
 * While this is null the camera screen explains that the model is missing
 * instead of crashing the bundle.
 */
export const DOMINO_MODEL_SOURCE: ModelSource | null = null;
