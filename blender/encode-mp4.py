# blender --background --factory-startup --python encode-mp4.py -- <frames folder> <out.mp4>
import bpy, os, sys
args = sys.argv[sys.argv.index('--') + 1:]; src, out = args[:2]; W, H, FPS, CRF = (int(args[2]), int(args[3]), int(args[4]), args[5]) if len(args) > 5 else (720, 432, 24, 'MEDIUM'); s = bpy.context.scene; r = s.render
files = sorted(f for f in os.listdir(src) if f.endswith('.png'))
ed = s.sequence_editor_create(); strips = ed.strips
st = strips.new_image('f', os.path.join(src, files[0]), 1, 1)
for f in files[1:]: st.elements.append(f)
s.frame_start, s.frame_end = 1, len(files); r.fps = FPS; r.resolution_x, r.resolution_y, r.resolution_percentage = W, H, 100
s.view_settings.view_transform = 'Standard'
if hasattr(r.image_settings, 'media_type'): r.image_settings.media_type = 'VIDEO'
r.image_settings.file_format = 'FFMPEG'; f = r.ffmpeg; f.format = 'MPEG4'; f.codec = 'H264'; f.constant_rate_factor = CRF; f.ffmpeg_preset = 'GOOD'; f.gopsize = 48; f.audio_codec = 'NONE'
r.use_file_extension = False; r.filepath = out; bpy.ops.render.render(animation=True); print('MP4', os.path.getsize(out))
