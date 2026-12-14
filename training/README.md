# Modelo de fichas en el teléfono

La cámara cuenta los puntos con un modelo de visión que corre **en el teléfono**: gratis, sin internet,
y las fotos nunca salen del dispositivo.

## Cómo funciona

1. **Foto** (`app/camera-score.tsx`): VisionCamera toma una foto. Solo se usa lo que está dentro del
   cuadro guía.
2. **Preparar la imagen** (`hooks/use-domino-detector.ts`): la foto se recorta a un cuadrado, se reduce a
   640×640 y se convierte en una lista de números RGB entre 0 y 1 (`pixelsToInputTensor`).
3. **Modelo** (`react-native-fast-tflite`): el modelo YOLO devuelve unas 8 400 "cajas candidatas". Cada una
   trae su posición y una puntuación para cada una de las 28 fichas.
4. **Decodificar** (`lib/domino-detector.ts`): se quedan las cajas con puntuación mayor a 0.4. Si dos cajas se
   enciman (NMS), se queda la más segura, para que una ficha cuente una sola vez. Cada caja se convierte en
   una ficha `[a, b]`.
5. **Revisar**: ves cada ficha, corriges con − / +, y al confirmar se suma el total con `addScoreToPlayer`.

## Entrenar el modelo (una sola vez, gratis)

1. Abre [`train_domino_detector.ipynb`](train_domino_detector.ipynb) en
   [Google Colab](https://colab.research.google.com) (Archivo → Subir notebook).
2. Elige GPU en *Entorno de ejecución → Cambiar tipo de entorno*.
3. Ejecuta las celdas. Te pide tu API key gratuita de Roboflow para bajar los datasets.
4. Al final se descarga `dominoes.tflite`. Cópialo a `assets/models/dominoes.tflite`.
5. En `lib/domino-model.ts` cambia `null` por `require('@/assets/models/dominoes.tflite')`.
6. Haz un build nuevo: `npm run build:android` (VisionCamera y TFLite son módulos nativos, no funcionan en
   Expo Go).

### Mejorar la precisión

Los datasets públicos son pequeños (unas 300 fotos). Unas 50 fotos de tus propias fichas, con tu luz y tu
mesa, mejoran mucho el resultado:

1. Sube las fotos a un proyecto gratis en Roboflow (tipo *Object Detection*).
2. Dibuja una caja por ficha y nómbrala `6-4`, `3-3`, etc.
3. Genera una versión y agrégala a `DATASETS` en el notebook.

## Contrato del modelo

La app espera exactamente esto (si cambias el entrenamiento, mantenlo):

- Entrada `[1, 640, 640, 3]` float32, RGB de 0 a 1.
- Salida `[1, 32, N]`: `cx, cy, w, h` y luego 28 puntuaciones en el orden de `DOMINO_CLASSES`
  (`0-0, 1-0, 1-1, 2-0, …, 6-6`).

## Licencias

- **Ultralytics YOLO** es AGPL-3.0. Si publicas la app con este modelo, el código de la app debe estar
  disponible bajo AGPL-3.0 (el repo ya es público, pero falta agregar el archivo de licencia).
- Dataset [DOMINO](https://universe.roboflow.com/marcos-carmona-5nom7/domino-pvxzq/dataset/6): CC BY 4.0,
  requiere dar crédito (por ejemplo en la pantalla de información).
- Dataset [Fichas Domino](https://universe.roboflow.com/carlos-rpvfg/fichas-domino/dataset/11): CC0.
