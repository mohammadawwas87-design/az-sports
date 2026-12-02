import json, base64, io, sys, os
from PIL import Image
src, dst = sys.argv[1], sys.argv[2]; os.makedirs(dst, exist_ok=True)
for k, v in json.load(open(src)).items():
    Image.open(io.BytesIO(base64.b64decode(v.split(',', 1)[1]))).convert('RGBA').save(os.path.join(dst, k.rsplit('.', 1)[0] + '.png'))
print('ok')
