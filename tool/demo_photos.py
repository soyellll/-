"""체험판에 쓰는 예시 사진을 만든다: python3 tool/demo_photos.py <scikit-image wheel> <scikit-learn wheel> <출력 폴더>"""
import io, json, os, random, sys, zipfile
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ski, skl, out = zipfile.ZipFile(sys.argv[1]), zipfile.ZipFile(sys.argv[2]), sys.argv[3]
os.makedirs(out, exist_ok=True)
FONT = os.path.join(os.path.dirname(__file__), '../assets/fonts/Pretendard-%s.otf')
DAY = 1440
photos = []


def src(name):
    z, p = (skl, 'sklearn/datasets/images/') if name in ('china.jpg', 'flower.jpg') else (ski, 'skimage/data/')
    return Image.open(io.BytesIO(z.read(p + name))).convert('RGB')


def add(img, ago, w=4032, mb=3.2, q=86, **info):
    """ago: 몇 분 전에 찍었는지."""
    img = img.copy()
    img.thumbnail((720, 720))
    i = f'p{len(photos):02d}'
    img.save(f'{out}/{i}.jpg', quality=q)
    photos.append(dict(id=i, file=f'{i}.jpg', ago=int(ago), w=w, h=round(w * img.height / img.width),
                       bytes=int(mb * 1e6), **info))


def crop(img, x, y, s, ratio=0.75):
    """왼쪽 위 (x, y)에서 폭 s 만큼(모두 비율) 잘라낸다. ratio = 가로/세로."""
    w = img.width * s
    h = min(w / ratio, img.height * (1 - y))
    w = min(h * ratio, img.width * (1 - x))
    return img.crop((int(img.width * x), int(img.height * y), int(img.width * x + w), int(img.height * y + h)))


cat, coffee, bike = src('chelsea.png'), src('coffee.png'), src('motorcycle_left.png')
astro, rocket, temple, flower = src('astronaut.png'), src('rocket.jpg'), src('china.jpg'), src('flower.jpg')
CAT, CUP, SKY = {'Cat': .95}, {'Coffee': .93, 'Cup': .8}, {'Sky': .9, 'Building': .8}
BIKE, FLOWER = {'Clock': .75, 'Product': .72}, {'Flower': .95, 'Plant': .9}

# 연속으로 찍은 사진과 메신저로 다시 받은 축소본 (중복)
add(cat, 2 * DAY, labels=CAT)
add(crop(cat, .004, .004, .99, 1.5), 2 * DAY + 1, labels=CAT, mb=3.1)
add(crop(cat, .0, .006, .99, 1.5), 2 * DAY + 1, labels=CAT, mb=3.0)
small = cat.resize((300, 200))
add(small, 1 * DAY, w=1280, mb=.2, q=60, labels=CAT)
add(temple, 9 * DAY, labels=SKY, mb=4.6)
add(crop(temple, .004, .004, .99, 1.5), 9 * DAY + 1, labels=SKY, mb=4.5)
add(coffee, 5 * DAY, labels=CUP, mb=3.8)
add(coffee.resize((300, 200)), 4 * DAY, w=1280, mb=.2, q=60, labels=CUP)
add(bike, 20 * DAY, labels=BIKE, mb=5.1)
add(src('motorcycle_right.png'), 20 * DAY, labels=BIKE, mb=5.0)
add(flower, 12 * DAY, labels=FLOWER, mb=3.6)
add(crop(flower, .0, .004, .99, 1.5), 12 * DAY + 1, labels=FLOWER, mb=3.5)

# 서로 다른 사진
add(crop(cat, .22, .0, .62, 1), 6 * DAY, labels=CAT)
add(crop(cat, .0, .0, .5), 15 * DAY, labels=CAT)
add(crop(cat, .45, .1, .5), 33 * DAY, labels=CAT)
add(crop(coffee, .28, .02, .62, 1), 7 * DAY, labels=CUP)
add(crop(coffee, .5, .45, .4, 1), 18 * DAY, labels=CUP)
add(crop(coffee, .1, .1, .5), 41 * DAY, labels=CUP)
add(crop(temple, .08, .0, .5), 9 * DAY + 30, labels=SKY, mb=4.1)
add(crop(temple, .5, .3, .5, 1.4), 9 * DAY + 55, labels={'Sky': .9, 'Lake': .8}, mb=3.9)
add(crop(temple, .15, .5, .4, 1), 9 * DAY + 80, labels={'Building': .8, 'Palace': .75}, mb=4.0)
add(rocket, 50 * DAY, labels={'Sky': .85, 'Tower': .8}, mb=2.6)
add(crop(rocket, .35, .2, .35), 50 * DAY + 20, labels={'Sky': .85, 'Tower': .8}, mb=2.4)
add(crop(flower, .3, .1, .45, 1), 12 * DAY + 40, labels=FLOWER)
add(crop(flower, .0, .3, .55), 28 * DAY, labels=FLOWER)
add(crop(bike, .0, .2, .5, 1), 21 * DAY, labels=BIKE)
add(crop(bike, .5, .2, .5, 1), 22 * DAY, labels=BIKE)
add(crop(astro, .1, .0, .6), 60 * DAY, faces=1, face=.05, labels={'Person': .9})
add(crop(astro, .25, .0, .4, 1), 61 * DAY, faces=1, face=.2, labels={'Selfie': .8})
add(src('grass.png'), 70 * DAY, labels={'Pattern': .6})
add(src('brick.png'), 71 * DAY, labels={'Pattern': .6})
add(crop(temple, .3, .02, .45, 1.7), 9 * DAY + 100, video=True, seconds=24, mb=48)
add(crop(cat, .1, .1, .8, 1.7), 16 * DAY, video=True, seconds=9, mb=17)

# 흔들리거나 까맣게 나온 사진
add(coffee.filter(ImageFilter.GaussianBlur(17)), 7 * DAY + 2, mb=1.9)
add(bike.filter(ImageFilter.GaussianBlur(18)), 23 * DAY, mb=2.0)
add(crop(cat, .2, .0, .6, 1).filter(ImageFilter.GaussianBlur(13)), 34 * DAY, mb=1.7)
random.seed(1)
dark = Image.new('RGB', (180, 240))
dark.putdata([(random.randint(0, 14),) * 3 for _ in range(180 * 240)])
add(dark.resize((540, 720), 0), 26 * DAY, w=3024, mb=1.2)


# 지어낸 캡처 화면
def f(size, weight='Regular'):
    return ImageFont.truetype(FONT % weight, size)


def screen(ago, text, draw, bg='white', mb=.6):
    im = Image.new('RGB', (360, 780), bg)
    g = ImageDraw.Draw(im)
    g.text((24, 14), '9:41', font=f(15, 'SemiBold'), fill='black')
    draw(g)
    add(im, ago, w=1080, mb=mb, shot=True, text=text)


def chat(ago, lines):
    def draw(g):
        y = 80
        for t, me in lines:
            w = g.textlength(t, font=f(17)) + 28
            x = 344 - w if me else 16
            g.rounded_rectangle((x, y, x + w, y + 40), 18, fill='#111' if me else 'white')
            g.text((x + 14, y + 10), t, font=f(17), fill='white' if me else '#111')
            y += 54
    screen(ago, '\n'.join(t for t, _ in lines) + '\n오후 3:20\n오후 3:25', draw, bg='#E9E9E9')


def page(ago, title, rows, bg='white', box=None):
    def draw(g):
        y = 310
        if box:
            g.rounded_rectangle((24, 80, 336, 340), 16, fill=box)
            y = 366
        g.text((24, y), title, font=f(26, 'SemiBold'), fill='#111')
        for k, r in enumerate(rows):
            g.text((24, y + 50 + k * 34), r, font=f(17), fill='#555')
    screen(ago, '\n'.join([title, *rows]), draw, bg)


chat(3 * DAY, [('토요일에 시간 돼?', 0), ('응 두 시쯤', 1), ('그럼 역 앞에서 봐', 0), ('좋아!', 1)])
chat(24 * DAY, [('자료 다 봤어', 1), ('고마워 내일 얘기하자', 0), ('몇 시가 편해?', 1), ('열 시', 0)])
page(8 * DAY, '인증번호 482913', ['[예시] 본인 확인을 위해', '입력해 주세요'])
page(30 * DAY, '인증번호 075261', ['[예시] 3분 안에', '입력해 주세요'])
page(38 * DAY, '배송 완료', ['[예시] 주문하신 상품이', '문 앞에 도착했어요'], box='#EDEDED')
page(10 * DAY, '골목 식당', ['영업 중 · 21:00에 종료', '방문자 리뷰 128', '예약하기'], box='#D8D8D8')
page(11 * DAY, '린넨 셔츠', ['39,000원', '무료 배송', '장바구니 담기'], box='#E4E0D8')
page(14 * DAY, '스탠드 조명', ['52,000원', '10% 할인 쿠폰', '구매하기'], box='#DCDCDC')

bill = Image.new('RGB', (540, 720), '#8d8a84')
g = ImageDraw.Draw(bill)
g.rectangle((90, 50, 450, 670), fill='#f7f5f0')
rows = ['영수증 (예시)', '아메리카노      4,500', '카페라떼        5,000', '합계            9,500원', '승인번호     00000000']
for k, r in enumerate(rows):
    g.text((120, 100 + k * 62), r, font=f(26), fill='#222')
add(bill, 5 * DAY + 20, w=3024, mb=2.1, text='\n'.join(rows), labels={'Paper': .8})

json.dump(photos, open(f'{out}/photos.json', 'w'), ensure_ascii=False)
print(len(photos), '장', sum(os.path.getsize(f'{out}/{x}') for x in os.listdir(out)) // 1024, 'KB')
