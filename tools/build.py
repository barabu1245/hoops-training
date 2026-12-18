"""Rebuilds the app data from a game export.

1. Run the game with -HAExportApp=<folder> (writes content.json, frames/<scene>/*.png and sounds/*.wav).
2. python tools/build.py <folder>
3. Bump VERSION in sw.js, commit and push (GitHub Pages publishes it).
"""
import json, os, subprocess, sys

src = sys.argv[1]
app = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
d = json.load(open(os.path.join(src, "content.json"), encoding="utf-8"))
with open(os.path.join(app, "content.js"), "w", encoding="utf-8", newline="\n") as f:
    f.write("// Generated from the game (-HAExportApp). Do not edit by hand: run tools/build.py.\nwindow.HOOPS = ")
    f.write(json.dumps(d, ensure_ascii=False, separators=(",", ":")) + ";\n")
# The off-screen renderer applies the sRGB curve twice: undo it once.
e = "255*if(lte(val/255\\,0.04045)\\,val/255/12.92\\,pow((val/255+0.055)/1.055\\,2.4))"
lut = f"lutrgb=r='{e}':g='{e}':b='{e}'"
os.makedirs(os.path.join(app, "media"), exist_ok=True)
for scene in d["scenes"]:
    fr = os.path.join(src, "frames", scene)
    if not os.path.isdir(fr):
        continue
    n = len(os.listdir(fr))
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-framerate", "25", "-i", os.path.join(fr, "%04d.png"), "-vf", lut + ",format=yuv420p",
                    "-c:v", "libx264", "-preset", "slow", "-crf", "28", "-movflags", "+faststart", "-an", os.path.join(app, "media", scene + ".mp4")], check=True)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", os.path.join(fr, "%04d.png" % (n * 2 // 5)), "-vf", lut + ",scale=640:-2", "-q:v", "5",
                    os.path.join(app, "media", scene + ".jpg")], check=True)
os.makedirs(os.path.join(app, "sounds"), exist_ok=True)
for s in ["whistle", "swish", "buzzer", "cheer", "success", "click"]:
    w = os.path.join(src, "sounds", s + ".wav")
    if os.path.exists(w):
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", w, "-c:a", "aac", "-b:a", "64k", os.path.join(app, "sounds", s + ".m4a")], check=True)
print("done:", len(d["scenes"]), "scenes")
