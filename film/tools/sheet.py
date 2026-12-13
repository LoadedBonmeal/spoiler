# A contact sheet with times: python3 tools/sheet.py film.mp4 sheet.png [frames a second=2] [columns=8] [width=300] [from second=0] [seconds]
import subprocess, sys
from PIL import Image, ImageDraw, ImageFont
src, out, fps, cols, wide, at = sys.argv[1], sys.argv[2], *[float(sys.argv[i]) if len(sys.argv) > i else d for i, d in ((3, 2), (4, 8), (5, 300), (6, 0))]
dur = ['-t', sys.argv[7]] if len(sys.argv) > 7 else []
cols, w, h = int(cols), int(wide), int(wide * 9 / 16) // 2 * 2
raw = subprocess.run(['ffmpeg', '-v', 'error', '-ss', str(at), *dur, '-i', src, '-vf', f'framestep={round(60 / fps)},scale={w}:{h}', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True, check=True).stdout
n = len(raw) // (w * h * 3); rows = -(-n // cols); sheet = Image.new('RGB', (cols * (w + 4), rows * (h + 22)), '#3a3a3a'); d = ImageDraw.Draw(sheet); font = ImageFont.load_default(14)
for i in range(n):
    x, y = i % cols * (w + 4), i // cols * (h + 22); t = at + i / fps
    sheet.paste(Image.frombytes('RGB', (w, h), raw[i * w * h * 3:(i + 1) * w * h * 3]), (x, y)); d.text((x + 6, y + h + 2), f'{t:.2f}s  f{round(t * 60)}', fill='#ffe23d', font=font)
sheet.save(out)
