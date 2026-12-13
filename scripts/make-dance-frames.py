"""Makes the two frame sheets for the Notebook dance from the CapCut export.

    python3 scripts/make-dance-frames.py ~/Movies/Video/Assets/Footage/nathalie-dance-cutout-on-black.mp4

Needs ffmpeg, Pillow, NumPy and OpenCV (pip install pillow numpy opencv-python-headless).
Steps: 20 fps at 288 x 512; the black background becomes transparent, with edge colours recovered
(the footage is the dancer over black, so colour = alpha x true colour); the CapCut chalk outline is
faded to about a third near the outside; 172 frames go on two 16 x 6 WebP sheets.
After running, bump ?v= on both sheets in notebook.html."""
import glob, os, subprocess, sys, tempfile
import cv2, numpy as np
from PIL import Image

def keyed(path):
    im = np.asarray(Image.open(path).convert('RGB')).astype(np.float32)
    alpha = np.clip((im.max(2) - 16) / 44, 0, 1)
    colour = np.clip(im / np.maximum(alpha, 1e-3)[..., None], 0, 255)
    colour[alpha == 0] = 0
    return colour, alpha

def soften_outline(alpha, inner=3.0, outer=6.0, keep=.35):
    """Opaque pixels close to the outside (the transparent area touching the frame's edges) keep
    only part of their alpha, ramping back to full strength `outer` pixels in."""
    clear = (alpha < .2).astype(np.uint8)
    _, labels = cv2.connectedComponents(clear, connectivity=4)
    edge = set(np.unique(np.concatenate([labels[0], labels[-1], labels[:, 0], labels[:, -1]]))) - {0}
    outside = np.isin(labels, list(edge)).astype(np.uint8)
    distance = cv2.distanceTransform(1 - outside, cv2.DIST_L2, 3)
    factor = np.clip(keep + (1 - keep) * (distance - inner) / (outer - inner), keep, 1)
    return alpha * np.where(outside == 1, 1, factor)

def main(video, out_dir='assets/images/editorial'):
    with tempfile.TemporaryDirectory() as tmp:
        subprocess.run(['ffmpeg', '-v', 'error', '-i', video, '-vf', 'fps=20,scale=288:512:flags=lanczos',
                        os.path.join(tmp, '%03d.png')], check=True)
        frames = sorted(glob.glob(os.path.join(tmp, '*.png')))
        print(len(frames), 'frames (the page expects 172)')
        for s in range(2):
            sheet = Image.new('RGBA', (16 * 288, 6 * 512), (0, 0, 0, 0))
            for i, path in enumerate(frames[s * 96:(s + 1) * 96]):
                colour, alpha = keyed(path)
                alpha = soften_outline(alpha)
                frame = Image.fromarray(np.dstack([colour, alpha * 255]).astype('uint8'), 'RGBA')
                sheet.paste(frame, ((i % 16) * 288, (i // 16) * 512))
            sheet.save(os.path.join(out_dir, f'home-dance-frames-{s + 1}.webp'), quality=80, method=4)

if __name__ == '__main__':
    main(*sys.argv[1:])
