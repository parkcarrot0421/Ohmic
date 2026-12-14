"""사진을 일부러 기울이고·돌리고·어둡게/밝게·작게·흐리게 바꾼 시험 사진을 만듭니다.
실행: python3 tests/augment.py app_1 app_2 app_3
→ tests/images/aug/<이름>_<변형>.jpg 와 tests/cases_aug.json (원본 정답을 그대로 씀)
bench 는 cases_aug.json 으로도 돌릴 수 있습니다."""
import json, os, sys
import numpy as np
from PIL import Image, ImageEnhance, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
IMG = os.path.join(HERE, 'images')
OUT = os.path.join(IMG, 'aug')
BG = (28, 30, 32)   # 돌리거나 기울일 때 생기는 빈 곳: 책상처럼 어두운 색


def persp(im, top=0.0, left=0.0):
    """원근 기울기: top>0 이면 사진 위쪽이 좁아짐(카메라가 아래에서 봄), left>0 이면 왼쪽이 좁아짐"""
    w, h = im.size
    dx, dy = w * top / 2, h * left / 2
    # 출력의 네 귀퉁이(왼위·왼아래·오른아래·오른위)가 원본의 어디서 오는지. 좁아지는 쪽은 원본 바깥까지 담아 작게 보임
    src = [(-dx, -dy), (0, h + dy), (w, h), (w + dx, 0)]
    # 실제 카메라처럼 원근 변환(호모그래피)으로: QUAD 는 쌍선형이라 크게 기울이면 격자가 휘어 실제 사진과 달라짐
    dst = [(0, 0), (0, h), (w, h), (w, 0)]
    A, b = [], []
    for (x, y), (u, v) in zip(dst, src):
        A.append([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.append(u)
        A.append([0, 0, 0, x, y, 1, -v * x, -v * y]); b.append(v)
    coef = np.linalg.solve(np.array(A, float), np.array(b, float))
    return im.transform((w, h), Image.PERSPECTIVE, tuple(coef), Image.BICUBIC, fillcolor=BG)


VARIANTS = {
    'rotL': lambda im: im.rotate(3.5, Image.BICUBIC, fillcolor=BG),
    'rotR': lambda im: im.rotate(-3, Image.BICUBIC, fillcolor=BG),
    'dark': lambda im: ImageEnhance.Brightness(im).enhance(.6),
    'bright': lambda im: ImageEnhance.Brightness(im).enhance(1.35),
    'bright2': lambda im: ImageEnhance.Brightness(im).enhance(1.18),
    'tiltTop': lambda im: persp(im, top=.08),
    'tiltSide': lambda im: persp(im, left=.10),
    'tiltTop4': lambda im: persp(im, top=.04),        # 조금만 기울인 사진 (보통 손으로 찍으면 이 정도)
    'tiltTopR': lambda im: persp(im, top=-.05),       # 반대로 (위가 넓어짐: 위에서 내려다봄)
    'tiltSide5': lambda im: persp(im, left=.05),
    'small': lambda im: im.resize((im.width * 55 // 100, im.height * 55 // 100), Image.LANCZOS),
    'soft': lambda im: ImageEnhance.Contrast(im).enhance(.75).filter(ImageFilter.GaussianBlur(1.6)),
    'warmDark': lambda im: Image.merge('RGB', [c.point(lambda v, k=k: v * k) for c, k in zip(ImageEnhance.Brightness(im).enhance(.75).split(), (1.08, 1.0, .82))]),
}


def main(names):
    os.makedirs(OUT, exist_ok=True)
    base = {c['file']: c for c in json.load(open(os.path.join(HERE, 'cases.json')))['cases']}
    cases = []
    for n in names:
        f = next(k for k in base if k.rsplit('.', 1)[0] == n)
        im = Image.open(os.path.join(IMG, f)).convert('RGB')
        for v, fn in VARIANTS.items():
            out = f'aug/{n}_{v}.jpg'
            fn(im).save(os.path.join(IMG, out), quality=90)
            cases.append({**base[f], 'file': out, 'desc': f'{base[f]["desc"]} [{v}]'})
    json.dump({'note': 'augment.py 로 만든 변형 사진', 'cases': cases}, open(os.path.join(HERE, 'cases_aug.json'), 'w'), ensure_ascii=False, indent=1)
    print(len(cases), 'images')


if __name__ == '__main__':
    main(sys.argv[1:] or ['app_1', 'app_2', 'app_3'])
