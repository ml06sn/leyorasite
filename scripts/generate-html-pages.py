#!/usr/bin/env python3
"""
Generates a pure multi-page HTML-only website inside `LEYORA_HTML/` containing ONLY `.html` files:
  - index.html
  - tours.html
  - trains.html
  - countries.html
  - reviews.html
  - cabinet.html
  - manager.html
And packages ONLY those `.html` files into `LEYORA_HTML.zip`.
"""
import base64
import json
import os
import shutil
import subprocess
import tempfile
import zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
IMG_DIR = os.path.join(ROOT, "src", "assets", "images")
OUT_DIR = os.path.join(ROOT, "LEYORA_HTML")
OUT_ZIP = os.path.join(ROOT, "LEYORA_HTML.zip")

CURRENCIES = {
    "RUB": {"code": "RUB", "symbol": "₽", "name": "Российский рубль", "rateFromUsd": 96.5},
    "KZT": {"code": "KZT", "symbol": "₸", "name": "Казахстанский тенге", "rateFromUsd": 495.0},
    "BYN": {"code": "BYN", "symbol": "Br", "name": "Белорусский рубль", "rateFromUsd": 3.28},
    "UZS": {"code": "UZS", "symbol": "сўм", "name": "Узбекский сум", "rateFromUsd": 12800},
    "EUR": {"code": "EUR", "symbol": "€", "name": "Евро", "rateFromUsd": 0.94},
    "USD": {"code": "USD", "symbol": "$", "name": "Доллар США", "rateFromUsd": 1.0},
    "GBP": {"code": "GBP", "symbol": "£", "name": "Фунт стерлингов", "rateFromUsd": 0.79},
    "CHF": {"code": "CHF", "symbol": "CHF", "name": "Швейцарский франк", "rateFromUsd": 0.88},
    "TRY": {"code": "TRY", "symbol": "₺", "name": "Турецкая лира", "rateFromUsd": 34.5},
    "AED": {"code": "AED", "symbol": "AED", "name": "Дирхам ОАЭ", "rateFromUsd": 3.67},
    "JPY": {"code": "JPY", "symbol": "¥", "name": "Японская иена", "rateFromUsd": 153.0},
    "NOK": {"code": "NOK", "symbol": "kr", "name": "Норвежская крона", "rateFromUsd": 11.0},
    "GEL": {"code": "GEL", "symbol": "₾", "name": "Грузинский лари", "rateFromUsd": 2.73},
    "THB": {"code": "THB", "symbol": "฿", "name": "Тайский бат", "rateFromUsd": 34.8},
}

RESIDENCE_COUNTRIES = [
    {"code": "RU", "name": "Россия", "currencyCode": "RUB"},
    {"code": "KZ", "name": "Казахстан", "currencyCode": "KZT"},
    {"code": "BY", "name": "Беларусь", "currencyCode": "BYN"},
    {"code": "UZ", "name": "Узбекистан", "currencyCode": "UZS"},
    {"code": "AE", "name": "ОАЭ", "currencyCode": "AED"},
    {"code": "TR", "name": "Турция", "currencyCode": "TRY"},
    {"code": "DE", "name": "Германия", "currencyCode": "EUR"},
    {"code": "IT", "name": "Италия", "currencyCode": "EUR"},
    {"code": "FR", "name": "Франция", "currencyCode": "EUR"},
    {"code": "ES", "name": "Испания", "currencyCode": "EUR"},
    {"code": "CH", "name": "Швейцария", "currencyCode": "CHF"},
    {"code": "GB", "name": "Великобритания", "currencyCode": "GBP"},
    {"code": "US", "name": "США", "currencyCode": "USD"},
    {"code": "JP", "name": "Япония", "currencyCode": "JPY"},
    {"code": "NO", "name": "Норвегия", "currencyCode": "NOK"},
    {"code": "GE", "name": "Грузия", "currencyCode": "GEL"},
    {"code": "TH", "name": "Таиланд", "currencyCode": "THB"},
]

SEED_DATA = {
    "countries": [
        {"id": 1, "code": "CH", "name": "Швейцария", "region": "Европа", "currencyCode": "CHF", "currencySymbol": "CHF", "visaInfo": "Шенгенская виза (оформление через визовый центр за 10 дней)", "climate": "Альпийский, зимой −4…+2 °C, летом +18…+24 °C", "description": "Панорамные железные дороги через ледники, бутик-шале в Церматте и термальные курорты Санкт-Морица."},
        {"id": 2, "code": "IT", "name": "Италия", "region": "Европа", "currencyCode": "EUR", "currencySymbol": "€", "visaInfo": "Шенгенская виза (поддержка бронями отелей и билетов включена)", "climate": "Средиземноморский, май–октябрь +22…+30 °C", "description": "Амальфитанское побережье, исторический Рим, скоростные поезда Frecciarossa и виллы с лимонными садами."},
        {"id": 3, "code": "JP", "name": "Япония", "region": "Азия", "currencyCode": "JPY", "currencySymbol": "¥", "visaInfo": "Туристическая виза (бесплатное оформление с ваучером агентства)", "climate": "Умеренный, весна (сакура) и осень (клёны) +15…+22 °C", "description": "Храмы Киото, скоростные экспрессы Синкансэн, традиционные рёканы с онсэнами и гастрономия Токио."},
        {"id": 4, "code": "TR", "name": "Турция", "region": "Ближний Восток", "currencyCode": "TRY", "currencySymbol": "₺", "visaInfo": "Безвизовый въезд до 60 дней для граждан РФ и СНГ", "climate": "Субтропический, весна и осень +20…+27 °C, лето +32 °C", "description": "Рассветные полёты на воздушных шарах в Каппадокии, отели Босфора и ночные спальные экспрессы."},
        {"id": 5, "code": "NO", "name": "Норвегия", "region": "Европа", "currencyCode": "NOK", "currencySymbol": "kr", "visaInfo": "Шенгенская виза (оформление под маршрут круиза и ж/д переезды)", "climate": "Северный морской, июнь–сентябрь +14…+20 °C", "description": "Изумрудные фьорды, водопады Аурландсфьорда и легендарная горная железная дорога Фломсбана."},
        {"id": 6, "code": "AE", "name": "ОАЭ", "region": "Ближний Восток", "currencyCode": "AED", "currencySymbol": "AED", "visaInfo": "Бесплатный штамп по прилёте на 90 дней", "climate": "Пустынный субтропический, октябрь–апрель +24…+31 °C", "description": "Приватные пляжные курорты Джумейры, архитектурный Дубай и сафари-кемпы в оазисе Лива."},
        {"id": 7, "code": "GE", "name": "Грузия", "region": "Кавказ", "currencyCode": "GEL", "currencySymbol": "₾", "visaInfo": "Безвизовый въезд до 365 дней по загранпаспорту", "climate": "Горный и субтропический, апрель–ноябрь +16…+28 °C", "description": "Винодельческие усадьбы Кахетии, горные вершины Казбеги и дневные экспрессы Тбилиси — Батуми."},
        {"id": 8, "code": "FR", "name": "Франция", "region": "Европа", "currencyCode": "EUR", "currencySymbol": "€", "visaInfo": "Шенгенская виза (поддержка бронями TGV и отелей включена)", "climate": "Умеренный и средиземноморский, май–октябрь +20…+29 °C", "description": "Париж, виноградники Бордо, скоростные поезда TGV Inoui и Лазурный берег от Ниццы до Монако."},
        {"id": 9, "code": "ES", "name": "Испания", "region": "Европа", "currencyCode": "EUR", "currencySymbol": "€", "visaInfo": "Шенгенская виза (консульский сбор и страховка оформляются агентством)", "climate": "Средиземноморский, солнце 300 дней в году, +18…+30 °C", "description": "Архитектура Барселоны, королевские дворцы Севильи, высокоскоростные поезда AVE и пляжи Коста-Бравы."},
        {"id": 10, "code": "TH", "name": "Таиланд", "region": "Азия", "currencyCode": "THB", "currencySymbol": "฿", "visaInfo": "Безвизовый въезд до 60 дней по загранпаспорту", "climate": "Тропический, высокий сезон ноябрь–апрель +27…+32 °C", "description": "Изумрудные бухты Андаманского моря, виллы на Пхукете, острова Пхи-Пхи и залив Пхангнга."},
    ],
    "hotels": [
        {"id": 1, "countryId": 1, "name": "Grand Hotel Kronenhof & Alpine Spa", "city": "Понтрезина / Санкт-Мориц", "stars": 5, "economyPriceUsd": 260, "luxuryPriceUsd": 680, "amenities": "Термальный спа-комплекс, панорамный бассейн, завтраки, трансфер от вокзала", "rating": "4.9"},
        {"id": 2, "countryId": 2, "name": "Villa Cimbrone & Belvedere Ravello", "city": "Равелло, Амальфи", "stars": 5, "economyPriceUsd": 240, "luxuryPriceUsd": 620, "amenities": "Частная терраса у моря, лимонный сад, ресторан мишлен-уровня", "rating": "4.9"},
        {"id": 3, "countryId": 3, "name": "Hoshinoya Kyoto Riverside Ryokan", "city": "Киото, Арасияма", "stars": 5, "economyPriceUsd": 230, "luxuryPriceUsd": 590, "amenities": "Горячие источники онсэн, чайная церемония, кайсэки-ужины", "rating": "4.9"},
        {"id": 4, "countryId": 4, "name": "Museum Cave Suites Cappadocia", "city": "Учхисар, Каппадокия", "stars": 5, "economyPriceUsd": 140, "luxuryPriceUsd": 390, "amenities": "Терраса для наблюдения за шарами, хаммам, завтрак на рассвете", "rating": "4.8"},
        {"id": 5, "countryId": 5, "name": "Aurland Fjord Lodge & Pier", "city": "Флом / Аурланд", "stars": 4, "economyPriceUsd": 195, "luxuryPriceUsd": 460, "amenities": "Сауна на воде, причал для каяков, станция Фломсбана в 300 м", "rating": "4.8"},
        {"id": 6, "countryId": 6, "name": "Jumeirah Al Qasr Coastal Resort", "city": "Дубай", "stars": 5, "economyPriceUsd": 280, "luxuryPriceUsd": 740, "amenities": "Частный пляж 2 км, 12 ресторанов, лаунж-доступ", "rating": "4.9"},
        {"id": 7, "countryId": 7, "name": "Rooms Hotel Kazbegi Alpine", "city": "Степанцминда / Тбилиси", "stars": 4, "economyPriceUsd": 120, "luxuryPriceUsd": 290, "amenities": "Каминная терраса, крытый бассейн, винный погреб", "rating": "4.8"},
        {"id": 8, "countryId": 8, "name": "Hôtel Cap-Estel & Riviera Terrace", "city": "Эз / Ницца, Лазурный берег", "stars": 5, "economyPriceUsd": 270, "luxuryPriceUsd": 710, "amenities": "Панорамный бассейн над морем, частный пляж, спа-центр", "rating": "4.9"},
        {"id": 9, "countryId": 9, "name": "Hotel Arts & Miramar Barcelona", "city": "Барселона", "stars": 5, "economyPriceUsd": 210, "luxuryPriceUsd": 560, "amenities": "Терраса с видом на море, спа на 43 этаже, трансфер с вокзала Сантс", "rating": "4.8"},
        {"id": 10, "countryId": 10, "name": "Rayavadee Andaman Pavilion", "city": "Краби / Пхукет", "stars": 5, "economyPriceUsd": 190, "luxuryPriceUsd": 540, "amenities": "Приватный пляж Рейли, катер до островов Пхи-Пхи, спа-павильон", "rating": "4.9"},
        {"id": 11, "countryId": 2, "name": "Palazzo Gritti Grand Canal", "city": "Венеция", "stars": 5, "economyPriceUsd": 290, "luxuryPriceUsd": 760, "amenities": "Приватный причал водного такси, венецианские завтраки, консьерж", "rating": "4.9"},
    ],
    "tours": [
        {"id": 1, "countryId": 1, "hotelId": 1, "title": "Альпийский маршрут: Ледниковый экспресс и Санкт-Мориц", "departureCity": "Москва / Астана", "destinationCity": "Санкт-Мориц — Церматт", "durationDays": 7, "transportType": "combined", "economyPriceUsd": 1650, "luxuryPriceUsd": 3890, "economySeats": 18, "luxurySeats": 6, "economyPerks": "Авиаперелёт эконом, вагон 2 класса Glacier Express, отель 5★ Classic Twin, завтраки", "luxuryPerks": "Бизнес-перелёт, вагон Excellence Class с ужином из 5 блюд, люкс Matterhorn Suite, трансфер", "departureDate": "2026-12-18", "imageUrl": "/src/assets/images/tour_swiss_alps_train_1796037829145.jpg", "description": "Неделя в сердце Швейцарских Альп: проезд по 291 мосту через перевал Оберальп, термы Энгадина и высокогорный Церматт."},
        {"id": 2, "countryId": 2, "hotelId": 2, "title": "Золотой берег Амальфи и скоростной экспресс из Рима", "departureCity": "Москва / Минск", "destinationCity": "Рим — Равелло — Позитано", "durationDays": 8, "transportType": "combined", "economyPriceUsd": 1420, "luxuryPriceUsd": 3250, "economySeats": 22, "luxurySeats": 8, "economyPerks": "Регулярный рейс, поезд Frecciarossa Standard, номер Courtyard, прогулка на катере", "luxuryPerks": "Перелёт бизнес-классом, вагон Executive Frecciarossa, люкс Sea Terrace, яхта на Капри", "departureDate": "2027-01-12", "imageUrl": "/src/assets/images/tour_amalfi_coast_1796037829668.jpg", "description": "Классика Италии: античный Рим, переезд на скоростном поезде в Неаполь и 5 ночей на вилле в Равелло над морем."},
        {"id": 3, "countryId": 3, "hotelId": 3, "title": "Храмы Киото и Синкансэн: Токио — Киото — Хаконэ", "departureCity": "Москва / Алматы", "destinationCity": "Токио — Киото", "durationDays": 10, "transportType": "combined", "economyPriceUsd": 2150, "luxuryPriceUsd": 4950, "economySeats": 16, "luxurySeats": 5, "economyPerks": "Перелёт, JR Pass Ordinary, номер Tatami Studio, обзорная экскурсия по Киото", "luxuryPerks": "Бизнес-класс, вагон Gran Class, павильон Imperial Maple, приватный гид", "departureDate": "2027-03-25", "imageUrl": "/src/assets/images/tour_kyoto_japan_1796037829527.jpg", "description": "Полное погружение в культуру Японии: от неонового Токио до тихих садов Киото на скорости 320 км/ч."},
        {"id": 4, "countryId": 4, "hotelId": 4, "title": "Рассветы Каппадокии и скальные люксы Учхисара", "departureCity": "Москва / Казань / Ташкент", "destinationCity": "Стамбул — Гёреме", "durationDays": 5, "transportType": "flight", "economyPriceUsd": 790, "luxuryPriceUsd": 1890, "economySeats": 30, "luxurySeats": 10, "economyPerks": "Прямой перелёт, групповой трансфер, номер Stone Arch, завтрак на террасе", "luxuryPerks": "Бизнес-зал, люкс с террасой, индивидуальный полёт на воздушном шаре, хаммам", "departureDate": "2026-12-10", "imageUrl": "/src/assets/images/tour_cappadocia_dawn_1796037830035.jpg", "description": "Пятидневное путешествие в вулканические долины Анатолии с ночёвкой в исторических пещерных сьютах."},
        {"id": 5, "countryId": 5, "hotelId": 5, "title": "Фьорды Норвегии и горная железная дорога Фломсбана", "departureCity": "Москва / Санкт-Петербург", "destinationCity": "Осло — Флом — Берген", "durationDays": 6, "transportType": "train", "economyPriceUsd": 1380, "luxuryPriceUsd": 2980, "economySeats": 20, "luxurySeats": 6, "economyPerks": "Поезд Бергенсбанен + Фломсбана, круиз по фьорду, кабина Nordic Timber", "luxuryPerks": "Первый класс Komfort, приватная лодка по фьорду, стеклянный лофт у воды", "departureDate": "2027-06-14", "imageUrl": "/src/assets/images/tour_norway_fjords_1796037830276.jpg", "description": "Самая живописная железнодорожная ветка Скандинавии с перепадом высот 866 метров и выходом прямо к причалу фьорда."},
        {"id": 6, "countryId": 6, "hotelId": 6, "title": "Побережье Джумейры: зимнее солнце Персидского залива", "departureCity": "Москва / Астана / Баку", "destinationCity": "Дубай", "durationDays": 7, "transportType": "flight", "economyPriceUsd": 1540, "luxuryPriceUsd": 3750, "economySeats": 26, "luxurySeats": 8, "economyPerks": "Прямой рейс, трансфер, номер Ocean Deluxe 5★, полупансион, частный пляж", "luxuryPerks": "Бизнес-класс, вилла с бассейном, Fast Track в аэропорту, персональный батлер", "departureDate": "2026-12-22", "imageUrl": "/src/assets/images/hero_travel_horizon_1796037829712.jpg", "description": "Неделя пляжного отдыха в курорте Джумейры с авторскими гастрономическими ужинами и прогулкой по заливу."},
        {"id": 7, "countryId": 7, "hotelId": 7, "title": "Кавказские вершины Казбега и винные долины Кахетии", "departureCity": "Москва / Екатеринбург", "destinationCity": "Тбилиси — Степанцминда — Сигнахи", "durationDays": 6, "transportType": "combined", "economyPriceUsd": 690, "luxuryPriceUsd": 1580, "economySeats": 24, "luxurySeats": 8, "economyPerks": "Прямой перелёт, поезд Stadler или трансфер, номер Forest View, дегустация вин", "luxuryPerks": "Бизнес-перелёт, люкс Kazbek Panoramic Suite, персональный сомелье и джип-тур", "departureDate": "2026-12-20", "imageUrl": "/src/assets/images/tour_georgia_kazbegi_1796038725550.jpg", "description": "Шесть дней среди заснеженных вершин Большого Кавказа, старинных монастырей и семейных виноделен Кахетии."},
        {"id": 8, "countryId": 8, "hotelId": 8, "title": "Париж и Лазурный берег на скоростном экспрессе TGV Inoui", "departureCity": "Москва / Стамбул", "destinationCity": "Париж — Ницца — Эз", "durationDays": 8, "transportType": "combined", "economyPriceUsd": 1690, "luxuryPriceUsd": 4120, "economySeats": 20, "luxurySeats": 6, "economyPerks": "Авиаперелёт эконом, поезд TGV Inoui 2 класс Париж — Ницца, номер Riviera Garden", "luxuryPerks": "Бизнес-класс, TGV Inoui 1 класс с лаунжем, люкс Mediterranean Cliff Suite", "departureDate": "2027-04-10", "imageUrl": "/src/assets/images/tour_france_riviera_1796038724690.jpg", "description": "Комбинированное путешествие по Франции: прогулки по Монмартру и переезд со скоростью 300 км/ч к бухтам Ниццы."},
        {"id": 9, "countryId": 9, "hotelId": 9, "title": "Барселона, Гауди и солнечная Андалусия на поезде AVE", "departureCity": "Москва / Астана", "destinationCity": "Барселона — Мадрид — Севилья", "durationDays": 8, "transportType": "combined", "economyPriceUsd": 1490, "luxuryPriceUsd": 3480, "economySeats": 22, "luxurySeats": 7, "economyPerks": "Регулярный перелёт, билеты AVE Estándar, номер Gothic Deluxe 5★", "luxuryPerks": "Бизнес-класс, AVE Prémium, пентхаус Seafront Sky, билеты в Саграду Фамилию", "departureDate": "2027-05-02", "imageUrl": "/src/assets/images/tour_spain_barcelona_1796038725794.jpg", "description": "Архитектурные шедевры Каталонии и ужин на террасах Средиземного моря с путешествием на скоростном поезде."},
        {"id": 10, "countryId": 10, "hotelId": 10, "title": "Острова Андаманского моря: виллы Краби и Пхукета", "departureCity": "Москва / Новосибирск / Алматы", "destinationCity": "Пхукет — Краби — Пхи-Пхи", "durationDays": 10, "transportType": "flight", "economyPriceUsd": 1340, "luxuryPriceUsd": 3690, "economySeats": 28, "luxurySeats": 8, "economyPerks": "Прямой рейс, катер на полуостров Рейли, павильон Tropical Garden 5★", "luxuryPerks": "Бизнес-класс, вилла Andaman Pool Villa у океана, частный лодочный чартер", "departureDate": "2027-01-18", "imageUrl": "/src/assets/images/tour_thailand_andaman_1796038725736.jpg", "description": "Десять дней среди изумрудных лагун и известняковых скал Таиланда с проживанием в тропических павильонах."},
        {"id": 11, "countryId": 2, "hotelId": 11, "title": "Венецианская лагуна, палаццо Гранд-канала и озеро Гарда", "departureCity": "Москва / Минск", "destinationCity": "Венеция — Верона — Гарда", "durationDays": 6, "transportType": "combined", "economyPriceUsd": 1520, "luxuryPriceUsd": 3640, "economySeats": 18, "luxurySeats": 6, "economyPerks": "Перелёт, водный трансфер по лагуне, номер Venetian Classic 5★, поезд до Вероны", "luxuryPerks": "Бизнес-класс, деревянное водное такси, люкс Grand Canal Suite, Дворец Дожей", "departureDate": "2027-04-20", "imageUrl": "/src/assets/images/tour_venice_dolomites_1796038727437.jpg", "description": "Искусство Возрождения, эспрессо на площади Сан-Марко и прогулки по каналам Венеции на деревянном катере."},
        {"id": 12, "countryId": 3, "hotelId": 3, "title": "Вид на Фудзи и горячие источники Хаконэ: зимний экспресс", "departureCity": "Москва / Владивосток", "destinationCity": "Токио — Хаконэ — озеро Аси", "durationDays": 7, "transportType": "train", "economyPriceUsd": 1980, "luxuryPriceUsd": 4490, "economySeats": 16, "luxurySeats": 5, "economyPerks": "Перелёт, экспресс Romancecar до Хаконэ, традиционный рёкан, круиз по озеру Аси", "luxuryPerks": "Бизнес-класс, вагон Observatory Deck, видовой сьют с личным онсэном на Фудзи", "departureDate": "2027-02-05", "imageUrl": "/src/assets/images/tour_fuji_hakone_1796038727751.jpg", "description": "Уединённый отдых на берегу озера Аси с панорамой заснеженной горы Фудзи и термальными источниками."},
        {"id": 13, "countryId": 1, "hotelId": 1, "title": "Бернина Экспресс и Женевское озеро: панорама 4 ледников", "departureCity": "Москва / Астана", "destinationCity": "Женева — Монтрё — Кур — Лугано", "durationDays": 7, "transportType": "train", "economyPriceUsd": 1580, "luxuryPriceUsd": 3520, "economySeats": 20, "luxurySeats": 6, "economyPerks": "Перелёт до Женевы, Swiss Travel Pass 2 класс, поезд Bernina Express, отели 4–5★", "luxuryPerks": "Бизнес-перелёт, Swiss Travel Pass 1 класс, места Excellence, сьюты в Альпах", "departureDate": "2027-03-08", "imageUrl": "/src/assets/images/tour_swiss_alps_train_1796037829145.jpg", "description": "Железнодорожное путешествие от Ривьеры Монтрё через альпийские перевалы к пальмам Лугано."},
        {"id": 14, "countryId": 4, "hotelId": 4, "title": "Стамбул двух континентов и ночной экспресс к Босфору", "departureCity": "Москва / Казань / Баку", "destinationCity": "Стамбул — Анкара — Каппадокия", "durationDays": 6, "transportType": "combined", "economyPriceUsd": 860, "luxuryPriceUsd": 2140, "economySeats": 26, "luxurySeats": 9, "economyPerks": "Перелёт, спальный экспресс Turistik Doğu, отель в центре и Учхисаре, завтраки", "luxuryPerks": "Бизнес-зал, приватное купе-люкс в поезде, терраса у Босфора и полёт на шаре", "departureDate": "2027-03-18", "imageUrl": "/src/assets/images/tour_cappadocia_dawn_1796037830035.jpg", "description": "Контраст имперского Стамбула на берегах Босфора и ландшафтов Каппадокии с переездом на экспрессе."},
    ],
    "trains": [
        {"id": 1, "countryId": 1, "trainNumber": "GEX-902", "trainName": "Glacier Panoramic Express", "departureStation": "Санкт-Мориц", "arrivalStation": "Церматт", "departureTime": "08:51", "arrivalTime": "16:38", "durationText": "7ч 47м", "departureDate": "2026-12-19", "economyPriceUsd": 195, "luxuryPriceUsd": 540, "economySeats": 48, "luxurySeats": 12, "economyPerks": "2 класс · панорамные окна от пола до потолка, аудиогид, розетки", "luxuryPerks": "Excellence Class · место у окна, бар-лаунж, сет из 5 блюд и шампанское"},
        {"id": 2, "countryId": 3, "trainNumber": "SHK-104", "trainName": "Shinkansen Nozomi Express", "departureStation": "Токио (Tokyo Station)", "arrivalStation": "Киото (Kyoto Station)", "departureTime": "09:30", "arrivalTime": "11:45", "durationText": "2ч 15м", "departureDate": "2027-03-26", "economyPriceUsd": 115, "luxuryPriceUsd": 265, "economySeats": 72, "luxurySeats": 18, "economyPerks": "Ordinary Car · 320 км/ч, широкие кресла, багажная полка", "luxuryPerks": "Green Car Luxury · увеличенное пространство для ног, тихий вагон, напитки"},
        {"id": 3, "countryId": 2, "trainNumber": "FR-9515", "trainName": "Frecciarossa 1000 Alta Velocità", "departureStation": "Рим Термини", "arrivalStation": "Неаполь Чентрале (трансфер Амальфи)", "departureTime": "10:10", "arrivalTime": "11:22", "durationText": "1ч 12м", "departureDate": "2027-01-13", "economyPriceUsd": 68, "luxuryPriceUsd": 185, "economySeats": 60, "luxurySeats": 14, "economyPerks": "Standard · скорость 300 км/ч, Wi-Fi портал, индивидуальный свет", "luxuryPerks": "Executive Class · 10 кожаных кресел в вагоне, приветственное меню"},
        {"id": 4, "countryId": 5, "trainNumber": "FLM-520", "trainName": "Flåmsbana Mountain Railway", "departureStation": "Мюрдал (высокогорный перевал)", "arrivalStation": "Флом (причал фьорда)", "departureTime": "12:15", "arrivalTime": "13:13", "durationText": "0ч 58м", "departureDate": "2027-06-15", "economyPriceUsd": 84, "luxuryPriceUsd": 210, "economySeats": 54, "luxurySeats": 14, "economyPerks": "Classic Coach · остановка у водопада Кьосфоссен, деревянная отделка", "luxuryPerks": "Fjord Panorama Cabin · приоритетная посадка, дегустация сыров, фото-гид"},
        {"id": 5, "countryId": 4, "trainNumber": "DOE-408", "trainName": "Turistik Doğu Ekspresi", "departureStation": "Анкара (Ankara Gar)", "arrivalStation": "Кайсери / Карс (Каппадокия)", "departureTime": "15:55", "arrivalTime": "22:40", "durationText": "6ч 45м", "departureDate": "2026-12-11", "economyPriceUsd": 75, "luxuryPriceUsd": 230, "economySeats": 40, "luxurySeats": 10, "economyPerks": "Пульман-вагон 2 класса · вагон-ресторан, панорамный обзор каньона", "luxuryPerks": "Приватное купе-люкс · двуспальный диван, мини-холодильник, ужин"},
        {"id": 6, "countryId": 7, "trainNumber": "STD-804", "trainName": "Stadler Caucasus Express", "departureStation": "Тбилиси Центральный", "arrivalStation": "Батуми (Черноморское побережье)", "departureTime": "08:00", "arrivalTime": "13:10", "durationText": "5ч 10м", "departureDate": "2026-12-16", "economyPriceUsd": 35, "luxuryPriceUsd": 95, "economySeats": 80, "luxurySeats": 16, "economyPerks": "2 класс · двухэтажный состав Stadler, Wi-Fi, панорама перевала", "luxuryPerks": "1 класс Бизнес · широкие кресла 2+1, кофе и хачапури в пути"},
        {"id": 7, "countryId": 8, "trainNumber": "TGV-6175", "trainName": "TGV Inoui Méditerranée", "departureStation": "Париж Лионский вокзал (Gare de Lyon)", "arrivalStation": "Ницца Вилль (Nice-Ville)", "departureTime": "09:42", "arrivalTime": "15:24", "durationText": "5ч 42м", "departureDate": "2027-04-12", "economyPriceUsd": 98, "luxuryPriceUsd": 255, "economySeats": 64, "luxurySeats": 16, "economyPerks": "2nde Classe · 300 км/ч, вагон-бистро, розетки и Wi-Fi", "luxuryPerks": "1ère Classe Business · просторные кресла, доступ в Grand Voyageur Lounge"},
        {"id": 8, "countryId": 9, "trainNumber": "AVE-2104", "trainName": "Renfe AVE Alta Velocidad", "departureStation": "Барселона Сантс (Barcelona Sants)", "arrivalStation": "Севилья Санта-Хуста", "departureTime": "08:30", "arrivalTime": "14:02", "durationText": "5ч 32м", "departureDate": "2027-05-04", "economyPriceUsd": 89, "luxuryPriceUsd": 225, "economySeats": 58, "luxurySeats": 14, "economyPerks": "Básico / Elige · 310 км/ч, эргономичные кресла, медиапортал", "luxuryPerks": "Prémium Class · кресла XXL, обед от шеф-повара с испанскими винами"},
    ],
    "reviews": [
        {"id": 1, "tourId": 1, "trainId": None, "rating": 5, "title": "Незабываемый переезд через Альпы в вагоне Excellence", "comment": "Оформляли путёвку в Санкт-Мориц на семью. Менеджер оперативно прислал ваучеры и ж/д билеты, а уведомления о готовности трансфера приходили прямо в кабинет.", "tripClass": "luxury", "authorName": "Елена Воронова", "authorCountry": "RU", "createdAt": "2026-12-01T10:15:00Z"},
        {"id": 2, "tourId": None, "trainId": 2, "rating": 5, "title": "Точность до минуты и удобная оплата в тенге", "comment": "Бронировал билеты на Синкансэн Токио — Киото в классе Green Car. Приятно, что цена сразу пересчиталась в KZT после выбора Казахстана в профиле.", "tripClass": "luxury", "authorName": "Тимур Алиханов", "authorCountry": "KZ", "createdAt": "2026-12-05T14:30:00Z"},
        {"id": 3, "tourId": 2, "trainId": None, "rating": 5, "title": "Амальфи без суеты и переплат", "comment": "Выбирали эконом-пакет с переездом на поезде Frecciarossa из Рима. Отличный баланс цены и уровня отеля в Равелло, всё прошло точно по графику.", "tripClass": "economy", "authorName": "Елена Воронова", "authorCountry": "RU", "createdAt": "2026-12-09T18:20:00Z"},
    ],
}

PAGES = [
    ("index", "index.html", "LEYORA — Бюро путешествий, туров и железных дорог"),
    ("tours", "tours.html", "LEYORA — Туры и путёвки"),
    ("trains", "trains.html", "LEYORA — Поезда и ж/д билеты"),
    ("countries", "countries.html", "LEYORA — Страны, визы и отели"),
    ("reviews", "reviews.html", "LEYORA — Отзывы путешественников"),
    ("cabinet", "cabinet.html", "LEYORA — Личный кабинет"),
    ("manager", "manager.html", "LEYORA — Панель продаж менеджера"),
]


def compress_images() -> dict[str, str]:
    images: dict[str, str] = {}
    with tempfile.TemporaryDirectory() as tmp:
        for fname in sorted(os.listdir(IMG_DIR)):
            if not fname.lower().endswith((".jpg", ".jpeg", ".png", ".webp")):
                continue
            src = os.path.join(IMG_DIR, fname)
            dst = os.path.join(tmp, fname)
            subprocess.run(
                [
                    "convert",
                    src,
                    "-resize",
                    "960x720>",
                    "-quality",
                    "78",
                    "-strip",
                    dst,
                ],
                check=True,
            )
            with open(dst, "rb") as f:
                b64 = base64.b64encode(f.read()).decode("ascii")
            images[f"/src/assets/images/{fname}"] = f"data:image/jpeg;base64,{b64}"
    return images


def images_for_page(page_key: str, all_images: dict[str, str]) -> dict[str, str]:
    hero_key = "/src/assets/images/hero_travel_horizon_1796037829712.jpg"
    if page_key == "index":
        keys = {hero_key} | {t["imageUrl"] for t in SEED_DATA["tours"][:6]}
        return {k: all_images[k] for k in sorted(keys) if k in all_images}
    if page_key == "tours":
        keys = {hero_key} | {t["imageUrl"] for t in SEED_DATA["tours"]}
        return {k: all_images[k] for k in sorted(keys) if k in all_images}
    return {hero_key: all_images[hero_key]} if hero_key in all_images else {}


HTML_TEMPLATE = r"""<!doctype html>
<html lang="ru">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>__PAGE_TITLE__</title>
  <style>
    :root {
      --bg: #f8fafc;
      --surface: #ffffff;
      --surface-alt: #f1f5f9;
      --surface-input: #f8fafc;
      --text: #0f172a;
      --text-muted: #475569;
      --text-soft: #64748b;
      --border: #e2e8f0;
      --border-strong: #cbd5e1;
      --accent: #0369a1;
      --accent-hover: #075985;
      --accent-soft: rgba(3, 105, 161, 0.09);
      --dark-btn: #0f172a;
      --dark-btn-hover: #1e293b;
      --success: #047857;
      --success-bg: rgba(4, 120, 87, 0.1);
      --danger: #be123c;
      --danger-bg: rgba(190, 18, 60, 0.08);
      --warn: #b45309;
      --shadow: 0 14px 36px rgba(15, 23, 42, 0.08);
      --font-sans: "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      --font-display: "Cormorant Garamond", Georgia, "Times New Roman", serif;
      --font-mono: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    }
    html.dark {
      --bg: #020617;
      --surface: #0f172a;
      --surface-alt: #1e293b;
      --surface-input: #020617;
      --text: #f1f5f9;
      --text-muted: #cbd5e1;
      --text-soft: #94a3b8;
      --border: #1e293b;
      --border-strong: #334155;
      --accent: #0284c7;
      --accent-hover: #0369a1;
      --accent-soft: rgba(56, 189, 248, 0.12);
      --dark-btn: #0369a1;
      --dark-btn-hover: #0284c7;
      --success: #34d399;
      --success-bg: rgba(16, 185, 129, 0.14);
      --danger: #fda4af;
      --danger-bg: rgba(190, 18, 60, 0.2);
      --warn: #fbbf24;
      --shadow: 0 20px 44px rgba(0, 0, 0, 0.45);
    }
    *, *::before, *::after { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      font-family: var(--font-sans);
      background: var(--bg);
      color: var(--text);
      line-height: 1.5;
      min-height: 100vh;
    }
    body { display: flex; flex-direction: column; }
    #app { flex: 1; display: flex; flex-direction: column; }
    main { flex: 1; }
    button, input, select, textarea { font-family: inherit; }
    button { cursor: pointer; }
    a { color: inherit; text-decoration: none; }
    .font-display { font-family: var(--font-display); }
    .mono { font-family: var(--font-mono); font-variant-numeric: tabular-nums; }
    .container { max-width: 1280px; margin: 0 auto; padding: 0 20px; }

    .topbar {
      position: sticky;
      top: 0;
      z-index: 30;
      background: color-mix(in srgb, var(--surface) 95%, transparent);
      backdrop-filter: blur(10px);
      border-bottom: 1px solid var(--border);
    }
    .topbar-inner {
      height: 64px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 20px;
    }
    .brand { display: inline-flex; align-items: center; gap: 10px; white-space: nowrap; }
    .brand-title { font-family: var(--font-display); font-size: 26px; font-weight: 700; letter-spacing: -0.02em; }
    .nav { display: flex; align-items: center; gap: 20px; overflow-x: auto; }
    .nav a {
      font-size: 14px;
      font-weight: 500;
      color: var(--text-muted);
      white-space: nowrap;
      padding: 6px 2px;
      border-bottom: 2px solid transparent;
    }
    .nav a:hover, .nav a.active { color: var(--accent); border-bottom-color: var(--accent); }
    @media (max-width: 820px) { .nav { display: none; } }

    .mobile-nav {
      display: none;
      gap: 8px;
      padding: 8px 20px;
      border-bottom: 1px solid var(--border);
      background: var(--surface);
      overflow-x: auto;
    }
    .mobile-nav a {
      font-size: 12px;
      font-weight: 600;
      padding: 6px 10px;
      border-radius: 7px;
      background: var(--surface-alt);
      white-space: nowrap;
    }
    .mobile-nav a.active { background: var(--accent); color: #fff; }
    @media (max-width: 820px) { .mobile-nav { display: flex; } }

    .btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      padding: 9px 16px;
      border-radius: 9px;
      border: 1px solid transparent;
      font-size: 13px;
      font-weight: 600;
      transition: background 0.15s, border-color 0.15s;
      white-space: nowrap;
    }
    .btn:disabled { opacity: 0.45; cursor: not-allowed; }
    .btn-primary { background: var(--accent); color: #fff; }
    .btn-primary:hover:not(:disabled) { background: var(--accent-hover); }
    .btn-dark { background: var(--dark-btn); color: #fff; }
    .btn-dark:hover:not(:disabled) { background: var(--dark-btn-hover); }
    .btn-success { background: #047857; color: #fff; }
    .btn-success:hover:not(:disabled) { background: #065f46; }
    .btn-subtle { background: var(--surface-alt); color: var(--text); border-color: var(--border); }
    .btn-subtle:hover:not(:disabled) { background: var(--border); }
    .btn-outline { background: transparent; color: var(--text); border-color: var(--border-strong); }
    .btn-outline:hover:not(:disabled) { background: var(--surface-alt); }

    .hero { position: relative; overflow: hidden; background: #0f172a; color: #fff; }
    .hero-bg { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; opacity: 0.72; }
    .hero-overlay { position: absolute; inset: 0; background: linear-gradient(to top, rgba(2,6,23,0.92), rgba(2,6,23,0.52), rgba(2,6,23,0.35)); }
    .hero-content { position: relative; padding: 60px 0 48px; }
    .hero-kicker { font-size: 12px; font-weight: 500; color: #7dd3fc; }
    .hero h1 { font-family: var(--font-display); font-size: clamp(34px, 4.8vw, 56px); line-height: 1.08; margin: 12px 0 14px; max-width: 780px; font-weight: 600; }
    .hero-lead { font-size: 16px; color: #e2e8f0; max-width: 680px; margin: 0; }

    .filter-bar {
      margin-top: 28px;
      padding: 16px;
      background: color-mix(in srgb, var(--surface) 96%, transparent);
      color: var(--text);
      border: 1px solid var(--border);
      border-radius: 14px;
      box-shadow: var(--shadow);
      display: grid;
      grid-template-columns: 2fr 1.3fr 1.2fr 1fr;
      gap: 12px;
      align-items: end;
    }
    @media (max-width: 900px) { .filter-bar { grid-template-columns: 1fr 1fr; } }
    @media (max-width: 560px) { .filter-bar { grid-template-columns: 1fr; } }

    .field-label { display: block; font-size: 11px; font-weight: 600; color: var(--text-soft); margin-bottom: 5px; }
    .input, .select, .textarea {
      width: 100%;
      padding: 10px 12px;
      font-size: 14px;
      background: var(--surface-input);
      border: 1px solid var(--border-strong);
      border-radius: 8px;
      color: var(--text);
      outline: none;
    }
    .input:focus, .select:focus, .textarea:focus { border-color: var(--accent); box-shadow: 0 0 0 2px var(--accent-soft); }

    .segmented {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 4px;
      padding: 4px;
      background: var(--surface-alt);
      border-radius: 9px;
      border: 1px solid var(--border);
    }
    .segmented button { border: 0; background: transparent; color: var(--text-soft); font-size: 12px; font-weight: 600; padding: 7px 6px; border-radius: 6px; }
    .segmented button.active { background: var(--surface); color: var(--text); box-shadow: 0 1px 3px rgba(0,0,0,0.08); }

    .strip { background: var(--surface); border-bottom: 1px solid var(--border); padding: 12px 0; }
    .strip-inner { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; font-size: 13px; }

    .section { padding: 48px 0; }
    .section-bordered { border-top: 1px solid var(--border); }
    .section-header { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 16px; margin-bottom: 24px; }
    .section-kicker { font-size: 12px; color: var(--text-soft); }
    .section h1, .section h2 { font-family: var(--font-display); font-size: clamp(28px, 3.6vw, 38px); font-weight: 600; margin: 4px 0 0; }
    .grid-3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 22px; }
    .grid-2 { display: grid; grid-template-columns: repeat(2, 1fr); gap: 22px; }
    @media (max-width: 1020px) { .grid-3 { grid-template-columns: repeat(2, 1fr); } }
    @media (max-width: 680px) { .grid-3, .grid-2 { grid-template-columns: 1fr; } }

    .card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 14px;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      transition: transform 0.18s;
    }
    .card:hover { transform: translateY(-2px); }
    .card-img-wrap { aspect-ratio: 4 / 3; overflow: hidden; background: var(--surface-alt); }
    .card-img { width: 100%; height: 100%; object-fit: cover; display: block; }
    .card-body { padding: 18px; flex: 1; display: flex; flex-direction: column; justify-content: space-between; gap: 14px; }
    .card-meta { font-size: 12px; color: var(--text-soft); }
    .card-title { font-size: 18px; font-weight: 600; margin: 6px 0; line-height: 1.3; }
    .card-desc { font-size: 13px; color: var(--text-muted); margin: 0; }
    .card-footer { border-top: 1px solid var(--border); padding-top: 14px; display: flex; flex-direction: column; gap: 10px; }
    .fare-row { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
    .fare-label { font-size: 12px; font-weight: 500; color: var(--text-muted); }
    .fare-label.lux { color: var(--accent); }
    .fare-price { font-size: 16px; font-weight: 700; }

    .train-card { background: var(--surface); border: 1px solid var(--border); border-radius: 14px; padding: 20px; display: flex; flex-direction: column; gap: 16px; }
    .train-head { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 12px; }
    .train-cabins { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; border-top: 1px solid var(--border); padding-top: 14px; }
    @media (max-width: 560px) { .train-cabins { grid-template-columns: 1fr; } }
    .cabin-box { background: var(--bg); border: 1px solid var(--border); border-radius: 10px; padding: 14px; display: flex; flex-direction: column; justify-content: space-between; gap: 10px; }

    .dir-list { background: var(--surface); border: 1px solid var(--border); border-radius: 14px; }
    .dir-item { padding: 16px 18px; display: flex; justify-content: space-between; gap: 16px; border-bottom: 1px solid var(--border); }
    .dir-item:last-child { border-bottom: 0; }

    .modal-backdrop {
      position: fixed;
      inset: 0;
      z-index: 60;
      background: rgba(2, 6, 23, 0.7);
      backdrop-filter: blur(4px);
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 16px;
      overflow-y: auto;
    }
    .modal { width: 100%; max-width: 580px; background: var(--surface); border: 1px solid var(--border); border-radius: 16px; box-shadow: var(--shadow); overflow: hidden; margin: auto; }
    .modal-sm { max-width: 440px; }
    .modal-head { display: flex; align-items: center; justify-content: space-between; padding: 16px 22px; border-bottom: 1px solid var(--border); }
    .modal-head h3 { font-family: var(--font-display); font-size: 24px; margin: 0; font-weight: 600; }
    .modal-body { padding: 22px; display: flex; flex-direction: column; gap: 14px; }
    .icon-btn { background: none; border: 0; color: var(--text-soft); font-size: 20px; padding: 4px 8px; border-radius: 6px; }
    .icon-btn:hover { background: var(--surface-alt); color: var(--text); }

    .alert-err { padding: 10px 12px; font-size: 13px; border-radius: 8px; background: var(--danger-bg); color: var(--danger); border: 1px solid color-mix(in srgb, var(--danger) 30%, transparent); }

    .chat-fab { position: fixed; bottom: 20px; right: 20px; z-index: 45; box-shadow: var(--shadow); padding: 12px 18px; font-size: 14px; }
    .chat-drawer {
      position: fixed;
      bottom: 20px;
      right: 20px;
      z-index: 55;
      width: min(390px, calc(100vw - 24px));
      max-height: 540px;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 14px;
      box-shadow: var(--shadow);
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }
    .chat-head { background: #0f172a; color: #fff; padding: 12px 16px; display: flex; align-items: center; justify-content: space-between; }
    .chat-messages { flex: 1; min-height: 250px; max-height: 340px; overflow-y: auto; padding: 14px; background: var(--bg); display: flex; flex-direction: column; gap: 10px; }
    .msg-wrap { display: flex; flex-direction: column; max-width: 86%; }
    .msg-wrap.me { align-self: flex-end; align-items: flex-end; }
    .msg-wrap.bot { align-self: flex-start; align-items: flex-start; }
    .msg-sender { font-size: 11px; color: var(--text-soft); margin-bottom: 3px; }
    .msg-bubble { padding: 10px 13px; border-radius: 12px; font-size: 13px; line-height: 1.45; }
    .msg-wrap.me .msg-bubble { background: var(--accent); color: #fff; }
    .msg-wrap.bot .msg-bubble { background: var(--surface); border: 1px solid var(--border); color: var(--text); }
    .chat-form { display: flex; gap: 8px; padding: 10px 12px; background: var(--surface); border-top: 1px solid var(--border); }

    .toast {
      position: fixed;
      top: 76px;
      right: 20px;
      z-index: 70;
      width: 320px;
      background: var(--surface);
      border: 1px solid var(--border-strong);
      border-radius: 12px;
      box-shadow: var(--shadow);
      padding: 14px 16px;
      display: flex;
      justify-content: space-between;
      gap: 10px;
    }

    .table-wrap { background: var(--surface); border: 1px solid var(--border); border-radius: 14px; overflow-x: auto; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; text-align: left; }
    th { font-size: 12px; color: var(--text-soft); font-weight: 600; padding: 12px 14px; border-bottom: 1px solid var(--border); }
    td { padding: 12px 14px; border-bottom: 1px solid var(--border); vertical-align: top; }
    tr:last-child td { border-bottom: 0; }
    .kpi-grid { display: grid; grid-template-columns: repeat(5, 1fr); gap: 14px; }
    @media (max-width: 900px) { .kpi-grid { grid-template-columns: repeat(2, 1fr); } }
    .kpi-card { background: var(--surface); border: 1px solid var(--border); border-radius: 12px; padding: 16px; }
    .tab-row { display: inline-flex; flex-wrap: wrap; gap: 4px; padding: 4px; background: var(--surface-alt); border: 1px solid var(--border); border-radius: 10px; }
    .tab-row button { border: 0; background: transparent; color: var(--text-soft); padding: 8px 14px; border-radius: 7px; font-size: 12px; font-weight: 600; }
    .tab-row button.active { background: var(--surface); color: var(--text); }

    footer { border-top: 1px solid var(--border); background: var(--surface); padding: 28px 0; font-size: 13px; color: var(--text-soft); }
  </style>
</head>
<body>
  <div id="app"></div>
  <div id="modal-root"></div>
  <div id="chat-root"></div>
  <div id="toast-root"></div>

  <script>
    (function () {
      const PAGE_KEY = __PAGE_KEY_JSON__;
      const IMAGES = __IMAGES_JSON__;
      const CURRENCIES = __CURRENCIES_JSON__;
      const RESIDENCE_COUNTRIES = __RESIDENCE_JSON__;
      const INITIAL_SEED = __SEED_JSON__;
      const STORAGE_KEY = 'leyora_html_pages_v1';
      const WNAME_PREFIX = 'LEYORA_STATE:';

      const STATUS_LABELS = {
        pending: 'Ожидает подтверждения',
        confirmed: 'Подтверждена',
        tickets_issued: 'Билеты и ваучер готовы',
        in_progress: 'В пути',
        completed: 'Завершена',
        cancelled: 'Отменена',
      };

      function esc(val) {
        return String(val == null ? '' : val)
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;')
          .replace(/'/g, '&#39;');
      }

      function simpleHash(str) {
        let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
        for (let i = 0; i < str.length; i++) {
          const ch = str.charCodeAt(i);
          h1 = Math.imul(h1 ^ ch, 2654435761);
          h2 = Math.imul(h2 ^ ch, 1597334677);
        }
        h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
        h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
        return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16);
      }

      function loadState() {
        try {
          const raw = localStorage.getItem(STORAGE_KEY);
          if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed && Array.isArray(parsed.tours) && Array.isArray(parsed.countries)) {
              return parsed;
            }
          }
        } catch (e) {}
        try {
          if (typeof window.name === 'string' && window.name.startsWith(WNAME_PREFIX)) {
            const parsed = JSON.parse(window.name.slice(WNAME_PREFIX.length));
            if (parsed && Array.isArray(parsed.tours) && Array.isArray(parsed.countries)) {
              return parsed;
            }
          }
        } catch (e) {}
        return {
          theme: 'light',
          guestCountryCode: 'RU',
          currentUserUid: null,
          users: [],
          countries: JSON.parse(JSON.stringify(INITIAL_SEED.countries)),
          hotels: JSON.parse(JSON.stringify(INITIAL_SEED.hotels)),
          tours: JSON.parse(JSON.stringify(INITIAL_SEED.tours)),
          trains: JSON.parse(JSON.stringify(INITIAL_SEED.trains)),
          reviews: JSON.parse(JSON.stringify(INITIAL_SEED.reviews)),
          bookings: [],
          notifications: [],
          chatMessages: [],
        };
      }

      let dbState = loadState();
      function saveState() {
        const json = JSON.stringify(dbState);
        try { localStorage.setItem(STORAGE_KEY, json); } catch (e) {}
        try { window.name = WNAME_PREFIX + json; } catch (e) {}
      }
      saveState();

      const params = new URLSearchParams(window.location.search);
      const ui = {
        cabinetTab: params.get('tab') || 'orders',
        managerTab: 'orders',
        activeChatClientUid: '',
        searchQuery: params.get('q') || '',
        selectedCountryId: params.get('country') || 'all',
        transportFilter: 'all',
        cabinFocus: 'both',
        chatOpen: false,
        modal: null,
        toast: null,
      };

      function applyTheme() {
        document.documentElement.classList.toggle('dark', dbState.theme === 'dark');
      }
      applyTheme();

      function currentUser() {
        if (!dbState.currentUserUid) return null;
        return dbState.users.find((u) => u.uid === dbState.currentUserUid) || null;
      }

      function currencyForCountry(code) {
        const c = RESIDENCE_COUNTRIES.find((x) => x.code === (code || 'RU').toUpperCase());
        return CURRENCIES[(c && c.currencyCode) || 'RUB'] || CURRENCIES.RUB;
      }

      function activeCurrencyCode() {
        const u = currentUser();
        return u ? u.currencyCode : currencyForCountry(dbState.guestCountryCode).code;
      }

      function convertUsd(usd, curCode) {
        const info = CURRENCIES[curCode] || CURRENCIES.USD;
        return Math.round(usd * info.rateFromUsd);
      }

      function formatMoney(amount, curCode) {
        const info = CURRENCIES[curCode] || CURRENCIES.USD;
        return new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 }).format(amount) + ' ' + info.symbol;
      }

      function formatUsd(usd, curCode) {
        return formatMoney(convertUsd(usd, curCode), curCode);
      }

      function isValidLuhn(cardNumber) {
        const digits = String(cardNumber || '').replace(/\D/g, '');
        if (digits.length < 13 || digits.length > 19) return false;
        let sum = 0;
        let dbl = false;
        for (let i = digits.length - 1; i >= 0; i--) {
          let d = parseInt(digits.charAt(i), 10);
          if (dbl) {
            d *= 2;
            if (d > 9) d -= 9;
          }
          sum += d;
          dbl = !dbl;
        }
        return sum % 10 === 0;
      }

      function detectCardBrand(digits) {
        if (digits.startsWith('220')) return 'МИР';
        if (digits.startsWith('4')) return 'Visa';
        if (/^5[1-5]/.test(digits) || /^2[2-7]/.test(digits)) return 'Mastercard';
        return 'Bank Card';
      }

      function showToast(title, message) {
        ui.toast = { title, message };
        renderToast();
        setTimeout(() => {
          if (ui.toast && ui.toast.title === title) {
            ui.toast = null;
            renderToast();
          }
        }, 5500);
      }

      function pushNotif(userUid, bookingId, title, message) {
        dbState.notifications.unshift({
          id: Date.now() + Math.floor(Math.random() * 1000),
          userUid,
          bookingId,
          title,
          message,
          isRead: false,
          createdAt: new Date().toISOString(),
        });
        saveState();
        const me = currentUser();
        if (me && me.uid === userUid) showToast(title, message);
      }

      function generateAssistantReply(question, curCode) {
        const q = question.toLowerCase();
        const country = dbState.countries.find((c) => {
          const stem = c.name.toLowerCase().slice(0, Math.max(4, c.name.length - 1));
          return q.includes(c.name.toLowerCase()) || q.includes(stem);
        });
        if (country) {
          const cTours = dbState.tours.filter((t) => t.countryId === country.id);
          const cTrains = dbState.trains.filter((t) => t.countryId === country.id);
          const parts = [
            'Направление ' + country.name + ' (' + country.region + '): ' + country.description,
            'Виза: ' + country.visaInfo + '. Климат: ' + country.climate + '.',
          ];
          if (cTours.length > 0) {
            const t = cTours[0];
            parts.push('Тур: «' + t.title + '» (' + t.durationDays + ' дн.) — Эконом от ' + formatUsd(t.economyPriceUsd, curCode) + ', Люкс от ' + formatUsd(t.luxuryPriceUsd, curCode) + '.');
          }
          if (cTrains.length > 0) {
            const tr = cTrains[0];
            parts.push('Поезд: ' + tr.trainName + ' (' + tr.departureStation + ' → ' + tr.arrivalStation + ', от ' + formatUsd(tr.economyPriceUsd, curCode) + ').');
          }
          return parts.join(' ');
        }
        if (q.includes('оплат') || q.includes('карт') || q.includes('сбп') || q.includes('валют') || q.includes('цен')) {
          return 'Оплатить заказ можно картой (МИР, Visa, Mastercard), по СБП / QR или по счёту юрлица. Цены пересчитываются в ' + curCode + ', а тестовая карта — 2200 7007 0000 0002.';
        }
        if (q.includes('виз') || q.includes('паспорт')) {
          return 'В Турцию, ОАЭ, Грузию и Таиланд действует безвизовый въезд; для Швейцарии, Италии, Франции, Испании, Норвегии и Японии агентство готовит пакет броней.';
        }
        if (q.includes('поезд') || q.includes('ж/д') || q.includes('билет') || q.includes('вагон')) {
          const sample = dbState.trains.slice(0, 3).map((tr) => tr.trainName + ' (' + tr.departureStation + ' — ' + tr.arrivalStation + ', от ' + formatUsd(tr.economyPriceUsd, curCode) + ')').join('; ');
          return 'В расписании ' + dbState.trains.length + ' поездов: ' + sample + '. Откройте страницу «Поезда» (trains.html).';
        }
        if (q.includes('тур') || q.includes('путёвк') || q.includes('путевк') || q.includes('отел')) {
          const sample = dbState.tours.slice(0, 3).map((t) => '«' + t.title + '» (от ' + formatUsd(t.economyPriceUsd, curCode) + ')').join('; ');
          return 'Доступно ' + dbState.tours.length + ' туров: ' + sample + '. Откройте страницу «Туры» (tours.html).';
        }
        return 'Здравствуйте! Я дежурный помощник LEYORA. На сайте ' + dbState.tours.length + ' туров и ' + dbState.trains.length + ' поездов по ' + dbState.countries.length + ' странам. Спросите про страну, поезда, визы или оплату!';
      }

      function logoSvg() {
        return '<svg width="30" height="30" viewBox="0 0 36 36" fill="none" aria-hidden="true">' +
          '<circle cx="18" cy="18" r="15" stroke="var(--accent)" stroke-width="1.75"></circle>' +
          '<ellipse cx="18" cy="18" rx="6.75" ry="15" stroke="currentColor" stroke-width="1.4" opacity="0.7"></ellipse>' +
          '<path d="M3.5 18H32.5" stroke="currentColor" stroke-width="1.25" opacity="0.5"></path>' +
          '<path d="M5.5 24.5C11.5 15.5 22.5 10 31.5 10.5" stroke="var(--accent)" stroke-width="2" stroke-linecap="round"></path>' +
          '<circle cx="29.5" cy="10.8" r="2.4" fill="var(--accent)"></circle></svg>';
      }

      function renderNavLinks(me) {
        const links = [
          ['index', 'index.html', 'Главная'],
          ['tours', 'tours.html', 'Туры'],
          ['trains', 'trains.html', 'Поезда'],
          ['countries', 'countries.html', 'Страны и отели'],
          ['reviews', 'reviews.html', 'Отзывы'],
        ];
        if (me && me.role === 'manager') {
          links.push(['manager', 'manager.html', 'Панель продаж']);
        }
        return links.map(([k, href, label]) => '<a href="' + href + '" class="' + (PAGE_KEY === k ? 'active' : '') + '">' + label + '</a>').join('');
      }

      function renderHeader(me) {
        return '<header class="topbar"><div class="container topbar-inner">' +
          '<a class="brand" href="index.html">' + logoSvg() + '<span class="brand-title">LEYORA</span></a>' +
          '<nav class="nav">' + renderNavLinks(me) + '</nav>' +
          '<div>' +
            (me
              ? '<a class="btn btn-dark" href="' + (PAGE_KEY === 'cabinet' ? 'index.html' : 'cabinet.html') + '">' + (PAGE_KEY === 'cabinet' ? 'На главную' : 'Личный кабинет') + '</a>'
              : '<button class="btn btn-primary" data-action="open-auth" data-mode="login">Войти / Регистрация</button>') +
          '</div>' +
        '</div><div class="mobile-nav">' + renderNavLinks(me) + '</div></header>';
      }

      function renderControlStrip(me) {
        const myUnread = me ? dbState.notifications.filter((n) => n.userUid === me.uid && !n.isRead).length : 0;
        return '<section class="strip"><div class="container strip-inner">' +
          '<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">' +
            '<span style="color:var(--text-muted)">Ваша страна и валюта:</span>' +
            '<select class="select" id="guest-currency-select" style="width:auto;padding:6px 10px;font-size:12px">' +
              RESIDENCE_COUNTRIES.map((c) => {
                const activeCode = me ? me.countryCode : dbState.guestCountryCode;
                return '<option value="' + c.code + '"' + (activeCode === c.code ? ' selected' : '') + '>' + esc(c.name) + ' (' + esc(c.currencyCode) + ')</option>';
              }).join('') +
            '</select>' +
          '</div>' +
          '<div style="display:flex;align-items:center;gap:10px">' +
            (me ? '<a class="btn btn-subtle" href="cabinet.html?tab=notifications">Уведомления (' + myUnread + ')</a>' : '') +
            '<button class="btn btn-subtle" data-action="toggle-theme">' + (dbState.theme === 'dark' ? 'Светлая тема' : 'Тёмная тема') + '</button>' +
          '</div>' +
        '</div></section>';
      }

      function renderTourCard(t, curCode, countryMap, hotelMap) {
        const cn = countryMap.get(t.countryId);
        const h = hotelMap.get(t.hotelId);
        const imgSrc = IMAGES[t.imageUrl] || IMAGES['/src/assets/images/hero_travel_horizon_1796037829712.jpg'] || '';
        const trType = t.transportType === 'train' ? 'Поезд' : t.transportType === 'combined' ? 'Авиа + Поезд' : 'Авиа';
        return '<article class="card">' +
          (imgSrc ? '<div class="card-img-wrap"><img class="card-img" src="' + imgSrc + '" alt="' + esc(t.title) + '" loading="lazy" /></div>' : '') +
          '<div class="card-body">' +
            '<div>' +
              '<div class="card-meta">' + esc(cn?.name || '') + ' · <span class="mono">' + t.durationDays + ' дн.</span> · ' + trType + '</div>' +
              '<h3 class="card-title">' + esc(t.title) + '</h3>' +
              '<p class="card-desc">' + esc(t.description) + '</p>' +
              (h ? '<div class="card-meta" style="margin-top:8px">Отель: ' + esc(h.name) + ' (' + h.stars + '★)</div>' : '') +
            '</div>' +
            '<div class="card-footer">' +
              (ui.cabinFocus !== 'luxury'
                ? '<div class="fare-row"><div><div class="fare-label">Эконом · ' + t.economySeats + ' мест</div><div class="fare-price mono">' + formatUsd(t.economyPriceUsd, curCode) + '</div></div>' +
                  '<button class="btn btn-subtle" data-action="book-tour" data-id="' + t.id + '" data-cls="economy">Оформить Эконом</button></div>'
                : '') +
              (ui.cabinFocus !== 'economy'
                ? '<div class="fare-row"><div><div class="fare-label lux">Люкс · ' + t.luxurySeats + ' мест</div><div class="fare-price mono">' + formatUsd(t.luxuryPriceUsd, curCode) + '</div></div>' +
                  '<button class="btn btn-primary" data-action="book-tour" data-id="' + t.id + '" data-cls="luxury">Оформить Люкс</button></div>'
                : '') +
            '</div>' +
          '</div>' +
        '</article>';
      }

      function renderTrainCard(tr, curCode, countryMap) {
        const cn = countryMap.get(tr.countryId);
        return '<div class="train-card">' +
          '<div class="train-head">' +
            '<div>' +
              '<div class="card-meta"><span class="mono" style="font-weight:700;color:var(--text)">' + esc(tr.trainNumber) + '</span> · ' + esc(cn?.name || '') + ' · <span class="mono">' + esc(tr.departureDate) + '</span></div>' +
              '<h3 class="card-title" style="margin-bottom:4px">' + esc(tr.trainName) + '</h3>' +
              '<div style="font-size:13px;color:var(--text-muted)">' + esc(tr.departureStation) + ' → ' + esc(tr.arrivalStation) + '</div>' +
            '</div>' +
            '<div style="text-align:right">' +
              '<div class="mono" style="font-size:18px;font-weight:700">' + esc(tr.departureTime) + ' — ' + esc(tr.arrivalTime) + '</div>' +
              '<div class="mono card-meta">' + esc(tr.durationText) + '</div>' +
            '</div>' +
          '</div>' +
          '<div class="train-cabins">' +
            (ui.cabinFocus !== 'luxury'
              ? '<div class="cabin-box"><div><div style="display:flex;justify-content:space-between;font-size:13px;font-weight:700"><span>Вагон Эконом</span><span class="mono">' + formatUsd(tr.economyPriceUsd, curCode) + '</span></div><div style="font-size:11px;color:var(--text-soft);margin-top:4px">' + esc(tr.economyPerks) + '</div></div>' +
                '<button class="btn btn-subtle" style="width:100%" data-action="book-train" data-id="' + tr.id + '" data-cls="economy">Билет Эконом (' + tr.economySeats + ' мест)</button></div>'
              : '') +
            (ui.cabinFocus !== 'economy'
              ? '<div class="cabin-box"><div><div style="display:flex;justify-content:space-between;font-size:13px;font-weight:700"><span style="color:var(--accent)">Вагон Люкс</span><span class="mono">' + formatUsd(tr.luxuryPriceUsd, curCode) + '</span></div><div style="font-size:11px;color:var(--text-soft);margin-top:4px">' + esc(tr.luxuryPerks) + '</div></div>' +
                '<button class="btn btn-primary" style="width:100%" data-action="book-train" data-id="' + tr.id + '" data-cls="luxury">Билет Люкс (' + tr.luxurySeats + ' мест)</button></div>'
              : '') +
          '</div>' +
        '</div>';
      }

      function renderFilterBar(showTransport) {
        return '<div class="filter-bar">' +
          '<div><label class="field-label">Поиск по стране, городу, вокзалу или отелю</label><input class="input" id="search-input" value="' + esc(ui.searchQuery) + '" placeholder="Швейцария, Киото, Glacier..." /></div>' +
          '<div><label class="field-label">Страна назначения</label><select class="select" id="country-select"><option value="all">Все страны (' + dbState.countries.length + ')</option>' +
            dbState.countries.map((c) => '<option value="' + c.id + '"' + (ui.selectedCountryId === String(c.id) ? ' selected' : '') + '>' + esc(c.name) + ' (' + esc(c.region) + ')</option>').join('') +
          '</select></div>' +
          (showTransport
            ? '<div><label class="field-label">Формат поездки</label><div class="segmented">' +
                '<button data-action="set-transport" data-val="all" class="' + (ui.transportFilter === 'all' ? 'active' : '') + '">Все</button>' +
                '<button data-action="set-transport" data-val="tours" class="' + (ui.transportFilter === 'tours' ? 'active' : '') + '">Туры</button>' +
                '<button data-action="set-transport" data-val="trains" class="' + (ui.transportFilter === 'trains' ? 'active' : '') + '">Поезда</button>' +
              '</div></div>'
            : '<div><label class="field-label">Быстрый переход</label><a class="btn btn-subtle" style="width:100%" href="trains.html">Смотреть все поезда</a></div>') +
          '<div><label class="field-label">Класс мест</label><select class="select" id="cabin-select">' +
            '<option value="both"' + (ui.cabinFocus === 'both' ? ' selected' : '') + '>Эконом и Люкс</option>' +
            '<option value="economy"' + (ui.cabinFocus === 'economy' ? ' selected' : '') + '>Только Эконом</option>' +
            '<option value="luxury"' + (ui.cabinFocus === 'luxury' ? ' selected' : '') + '>Только Люкс</option>' +
          '</select></div>' +
        '</div>';
      }

      function filterToursList(countryMap, hotelMap) {
        const q = ui.searchQuery.trim().toLowerCase();
        return dbState.tours.filter((t) => {
          if (ui.selectedCountryId !== 'all' && String(t.countryId) !== ui.selectedCountryId) return false;
          if (!q) return true;
          const cn = (countryMap.get(t.countryId)?.name || '').toLowerCase();
          const hn = (hotelMap.get(t.hotelId)?.name || '').toLowerCase();
          return t.title.toLowerCase().includes(q) || t.destinationCity.toLowerCase().includes(q) || t.departureCity.toLowerCase().includes(q) || cn.includes(q) || hn.includes(q);
        });
      }

      function filterTrainsList(countryMap) {
        const q = ui.searchQuery.trim().toLowerCase();
        return dbState.trains.filter((tr) => {
          if (ui.selectedCountryId !== 'all' && String(tr.countryId) !== ui.selectedCountryId) return false;
          if (!q) return true;
          const cn = (countryMap.get(tr.countryId)?.name || '').toLowerCase();
          return tr.trainName.toLowerCase().includes(q) || tr.trainNumber.toLowerCase().includes(q) || tr.departureStation.toLowerCase().includes(q) || tr.arrivalStation.toLowerCase().includes(q) || cn.includes(q);
        });
      }

      function renderIndex(me) {
        const curCode = activeCurrencyCode();
        const countryMap = new Map(dbState.countries.map((c) => [c.id, c]));
        const hotelMap = new Map(dbState.hotels.map((h) => [h.id, h]));
        const toursList = ui.transportFilter === 'trains' ? [] : filterToursList(countryMap, hotelMap).slice(0, 6);
        const trainsList = ui.transportFilter === 'tours' ? [] : filterTrainsList(countryMap).slice(0, 4);
        const heroImg = IMAGES['/src/assets/images/hero_travel_horizon_1796037829712.jpg'] || '';

        let html = '<section class="hero">' +
          (heroImg ? '<img class="hero-bg" src="' + heroImg + '" alt="Побережье и горный виадук" />' : '') +
          '<div class="hero-overlay"></div>' +
          '<div class="container hero-content">' +
            '<div class="hero-kicker">Информационная система бюро путешествий · Туры, отели и железные дороги</div>' +
            '<h1>Индивидуальные туры, отели и экспрессы по всему миру</h1>' +
            '<p class="hero-lead">Выбирайте направление, сравнивайте места эконом и люкс класса, оплачивайте путёвки в валюте вашей страны и отслеживайте статус поездки в реальном времени.</p>' +
            renderFilterBar(true) +
          '</div></section>' +
          renderControlStrip(me);

        if (ui.transportFilter !== 'trains') {
          html += '<section class="section"><div class="container">' +
            '<div class="section-header"><div><div class="section-kicker">01. Популярные маршруты</div><h2>Избранные туры и путёвки</h2></div>' +
            '<a class="btn btn-outline" href="tours.html">Все туры (' + dbState.tours.length + ') →</a></div>' +
            (toursList.length === 0
              ? '<div class="card" style="padding:36px;text-align:center;color:var(--text-soft)">Туры не найдены.</div>'
              : '<div class="grid-3">' + toursList.map((t) => renderTourCard(t, curCode, countryMap, hotelMap)).join('') + '</div>') +
          '</div></section>';
        }

        if (ui.transportFilter !== 'tours') {
          html += '<section class="section section-bordered"><div class="container">' +
            '<div class="section-header"><div><div class="section-kicker">02. Скоростные и панорамные экспрессы</div><h2>Популярные ж/д направления</h2></div>' +
            '<a class="btn btn-outline" href="trains.html">Все поезда (' + dbState.trains.length + ') →</a></div>' +
            (trainsList.length === 0
              ? '<div class="card" style="padding:36px;text-align:center;color:var(--text-soft)">Поезда не найдены.</div>'
              : '<div class="grid-2">' + trainsList.map((tr) => renderTrainCard(tr, curCode, countryMap)).join('') + '</div>') +
          '</div></section>';
        }

        html += '<section class="section section-bordered"><div class="container">' +
          '<div class="section-header"><div><div class="section-kicker">03. Впечатления клиентов</div><h2>Отзывы путешественников</h2></div>' +
          '<a class="btn btn-outline" href="reviews.html">Все отзывы (' + dbState.reviews.length + ') →</a></div>' +
          '<div class="grid-3">' + dbState.reviews.slice(0, 3).map((r) =>
            '<article class="card" style="padding:18px;justify-content:space-between">' +
              '<div><div style="display:flex;justify-content:space-between;font-size:12px;color:var(--text-soft);margin-bottom:8px"><span style="color:#f59e0b">' + '★'.repeat(r.rating) + '</span><span>Класс ' + (r.tripClass === 'luxury' ? 'Люкс' : 'Эконом') + '</span></div>' +
              '<h3 style="font-size:16px;margin:0 0 6px">' + esc(r.title) + '</h3><p class="card-desc">' + esc(r.comment) + '</p></div>' +
              '<div style="border-top:1px solid var(--border);margin-top:14px;padding-top:10px;display:flex;justify-content:space-between;font-size:12px;color:var(--text-soft)"><span style="font-weight:600;color:var(--text)">' + esc(r.authorName) + '</span><span class="mono">' + new Date(r.createdAt).toLocaleDateString('ru-RU') + '</span></div>' +
            '</article>'
          ).join('') + '</div></div></section>';
        return html;
      }

      function renderToursPage(me) {
        const curCode = activeCurrencyCode();
        const countryMap = new Map(dbState.countries.map((c) => [c.id, c]));
        const hotelMap = new Map(dbState.hotels.map((h) => [h.id, h]));
        const list = filterToursList(countryMap, hotelMap);
        return renderControlStrip(me) +
          '<section class="section"><div class="container">' +
            '<div class="section-header"><div><div class="section-kicker">Полный каталог</div><h1>Туры и путёвки с выбором класса</h1></div>' +
            '<div class="mono" style="font-size:12px;color:var(--text-soft)">Найдено маршрутов: ' + list.length + '</div></div>' +
            '<div style="margin-bottom:28px">' + renderFilterBar(false) + '</div>' +
            (list.length === 0
              ? '<div class="card" style="padding:36px;text-align:center;color:var(--text-soft)">По вашему запросу туров не найдено.</div>'
              : '<div class="grid-3">' + list.map((t) => renderTourCard(t, curCode, countryMap, hotelMap)).join('') + '</div>') +
          '</div></section>';
      }

      function renderTrainsPage(me) {
        const curCode = activeCurrencyCode();
        const countryMap = new Map(dbState.countries.map((c) => [c.id, c]));
        const list = filterTrainsList(countryMap);
        return renderControlStrip(me) +
          '<section class="section"><div class="container">' +
            '<div class="section-header"><div><div class="section-kicker">Международное расписание</div><h1>Поезда в разные направления</h1></div>' +
            '<div class="mono" style="font-size:12px;color:var(--text-soft)">Рейсов: ' + list.length + '</div></div>' +
            '<div class="filter-bar" style="margin-top:0;margin-bottom:28px;grid-template-columns:2fr 1.2fr 1fr">' +
              '<div><label class="field-label">Поиск рейса или станции</label><input class="input" id="search-input" value="' + esc(ui.searchQuery) + '" placeholder="Glacier, Киото, Париж..." /></div>' +
              '<div><label class="field-label">Страна</label><select class="select" id="country-select"><option value="all">Все страны</option>' +
                dbState.countries.map((c) => '<option value="' + c.id + '"' + (ui.selectedCountryId === String(c.id) ? ' selected' : '') + '>' + esc(c.name) + '</option>').join('') +
              '</select></div>' +
              '<div><label class="field-label">Класс вагона</label><select class="select" id="cabin-select"><option value="both"' + (ui.cabinFocus === 'both' ? ' selected' : '') + '>Эконом и Люкс</option><option value="economy"' + (ui.cabinFocus === 'economy' ? ' selected' : '') + '>Только Эконом</option><option value="luxury"' + (ui.cabinFocus === 'luxury' ? ' selected' : '') + '>Только Люкс</option></select></div>' +
            '</div>' +
            (list.length === 0
              ? '<div class="card" style="padding:36px;text-align:center;color:var(--text-soft)">Поезда не найдены.</div>'
              : '<div class="grid-2">' + list.map((tr) => renderTrainCard(tr, curCode, countryMap)).join('') + '</div>') +
          '</div></section>';
      }

      function renderCountriesPage(me) {
        const curCode = activeCurrencyCode();
        return renderControlStrip(me) +
          '<section class="section"><div class="container">' +
            '<div class="section-header"><div><div class="section-kicker">Справочник направлений</div><h1>Страны, визовые правила и отели</h1></div></div>' +
            '<div class="grid-2">' +
              '<div><h3 style="font-size:15px;margin:0 0 12px">Открытые страны (' + dbState.countries.length + ')</h3><div class="dir-list">' +
                dbState.countries.map((c) => '<div class="dir-item"><div><div style="font-size:14px;font-weight:600">' + esc(c.name) + ' <span style="font-weight:400;color:var(--text-soft);font-size:12px">· ' + esc(c.region) + ' · ' + esc(c.currencyCode) + '</span></div><p class="card-desc" style="margin-top:4px">' + esc(c.description) + '</p><div style="font-size:11px;color:var(--text-soft);margin-top:4px">Виза: ' + esc(c.visaInfo) + '</div></div><a class="btn btn-subtle" style="align-self:flex-start" href="tours.html?country=' + c.id + '">Туры →</a></div>').join('') +
              '</div></div>' +
              '<div><h3 style="font-size:15px;margin:0 0 12px">Отели размещения (' + dbState.hotels.length + ')</h3><div class="dir-list">' +
                dbState.hotels.map((h) => '<div class="dir-item"><div><div style="font-size:14px;font-weight:600">' + esc(h.name) + ' <span class="mono" style="color:#d97706;font-size:12px">' + h.stars + '★ · ' + esc(h.rating) + '</span></div><div style="font-size:12px;color:var(--text-soft);margin-top:3px">' + esc(h.city) + ' · ' + esc(h.amenities) + '</div></div><div class="mono" style="text-align:right;font-size:12px;white-space:nowrap"><div>Эконом: ' + formatUsd(h.economyPriceUsd, curCode) + '</div><div style="color:var(--accent);font-weight:700;margin-top:3px">Люкс: ' + formatUsd(h.luxuryPriceUsd, curCode) + '</div></div></div>').join('') +
              '</div></div>' +
            '</div>' +
          '</div></section>';
      }

      function renderReviewsPage(me) {
        return renderControlStrip(me) +
          '<section class="section"><div class="container">' +
            '<div class="section-header"><div><div class="section-kicker">Проверенные впечатления</div><h1>Отзывы путешественников</h1></div>' +
            '<button class="btn btn-dark" data-action="open-review">Написать отзыв</button></div>' +
            '<div class="grid-3">' + dbState.reviews.map((r) =>
              '<article class="card" style="padding:18px;justify-content:space-between">' +
                '<div><div style="display:flex;justify-content:space-between;font-size:12px;color:var(--text-soft);margin-bottom:8px"><span style="color:#f59e0b">' + '★'.repeat(r.rating) + '</span><span>Класс ' + (r.tripClass === 'luxury' ? 'Люкс' : 'Эконом') + '</span></div>' +
                '<h3 style="font-size:16px;margin:0 0 6px">' + esc(r.title) + '</h3><p class="card-desc">' + esc(r.comment) + '</p></div>' +
                '<div style="border-top:1px solid var(--border);margin-top:14px;padding-top:10px;display:flex;justify-content:space-between;font-size:12px;color:var(--text-soft)"><span style="font-weight:600;color:var(--text)">' + esc(r.authorName) + ' (' + esc(r.authorCountry) + ')</span><span class="mono">' + new Date(r.createdAt).toLocaleDateString('ru-RU') + '</span></div>' +
              '</article>'
            ).join('') + '</div>' +
          '</div></section>';
      }

      function renderCabinetPage(me) {
        if (!me) {
          return renderControlStrip(null) + '<section class="section"><div class="container"><div class="card" style="padding:48px;text-align:center;max-width:520px;margin:0 auto;gap:16px">' +
            '<h1 class="font-display" style="margin:0;font-size:32px">Личный кабинет путешественника</h1>' +
            '<p class="card-desc">Войдите или зарегистрируйтесь, чтобы видеть историю путёвок, оплачивать заказы онлайн и управлять валютой.</p>' +
            '<div style="display:flex;gap:10px;justify-content:center"><button class="btn btn-primary" data-action="open-auth" data-mode="login">Войти</button><button class="btn btn-subtle" data-action="open-auth" data-mode="register">Регистрация</button></div>' +
          '</div></div></section>';
        }
        const myBookings = dbState.bookings.filter((b) => b.userUid === me.uid);
        const myNotifs = dbState.notifications.filter((n) => n.userUid === me.uid);
        const unread = myNotifs.filter((n) => !n.isRead).length;
        const country = RESIDENCE_COUNTRIES.find((c) => c.code === me.countryCode);

        let html = '<section class="section"><div class="container" style="display:flex;flex-direction:column;gap:24px">';
        html += '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-end;gap:14px;border-bottom:1px solid var(--border);padding-bottom:18px">' +
          '<div><div class="section-kicker">Личный кабинет · ' + esc(country?.name || me.countryCode) + ' (' + esc(me.currencyCode) + ')</div>' +
          '<h1 class="font-display" style="margin:4px 0 0;font-size:34px">' + esc(me.fullName || me.email) + '</h1></div>' +
          '<div style="display:flex;gap:10px"><a class="btn btn-subtle" href="tours.html">Подобрать тур</a><button class="btn btn-outline" data-action="logout">Выйти</button></div>' +
        '</div>';

        html += '<div class="tab-row">' +
          '<button class="' + (ui.cabinetTab === 'orders' ? 'active' : '') + '" data-action="cab-tab" data-tab="orders">История заказов (' + myBookings.length + ')</button>' +
          '<button class="' + (ui.cabinetTab === 'notifications' ? 'active' : '') + '" data-action="cab-tab" data-tab="notifications">Уведомления о поездках' + (unread > 0 ? ' (' + unread + ')' : '') + '</button>' +
          '<button class="' + (ui.cabinetTab === 'profile' ? 'active' : '') + '" data-action="cab-tab" data-tab="profile">Профиль и валюта</button>' +
        '</div>';

        if (ui.cabinetTab === 'orders') {
          if (myBookings.length === 0) {
            html += '<div class="card" style="padding:40px;text-align:center"><h3>У вас пока нет оформленных путёвок</h3><p class="card-desc" style="margin-bottom:16px">Выберите тур или ж/д билет в каталоге и оплатите онлайн.</p><div><a class="btn btn-primary" href="tours.html">Перейти к турам</a></div></div>';
          } else {
            html += myBookings.map((b) => '<div class="card" style="padding:20px;flex-direction:row;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:16px">' +
              '<div>' +
                '<div class="card-meta"><span class="mono" style="font-weight:700;color:var(--text)">' + esc(b.bookingCode) + '</span> · ' + (b.bookingType === 'tour' ? 'Турпакет' : 'Ж/д билет') + ' · Класс ' + (b.cabinClass === 'luxury' ? 'Люкс' : 'Эконом') + ' · <span class="mono">' + esc(b.travelDate) + '</span></div>' +
                '<h3 style="margin:6px 0;font-size:18px">' + esc(b.itemTitle) + '</h3>' +
                '<div style="font-size:12px;color:var(--text-muted)">Пассажиры (' + b.passengersCount + '): ' + esc(b.passengerNames) + '</div>' +
                (b.payment ? '<div class="mono" style="font-size:12px;color:var(--success);margin-top:4px">Оплачено · ' + esc(b.payment.cardBrand) + (b.payment.cardLast4 ? ' •••• ' + esc(b.payment.cardLast4) : '') + ' · ' + esc(b.payment.gatewayTxId) + '</div>' : '') +
              '</div>' +
              '<div style="text-align:right">' +
                '<div style="font-size:12px;font-weight:600;color:var(--accent)">' + esc(STATUS_LABELS[b.status] || b.status) + '</div>' +
                '<div class="mono" style="font-size:20px;font-weight:700;margin:4px 0 10px">' + formatMoney(b.totalAmountLocal, b.currencyCode) + '</div>' +
                '<div style="display:flex;gap:8px;justify-content:flex-end">' +
                  (b.paymentStatus !== 'paid' && b.status !== 'cancelled' ? '<button class="btn btn-success" data-action="pay-existing" data-id="' + b.id + '">Оплатить онлайн</button>' : '') +
                  '<button class="btn btn-outline" data-action="open-review">Оставить отзыв</button>' +
                '</div>' +
              '</div>' +
            '</div>').join('');
          }
        } else if (ui.cabinetTab === 'notifications') {
          html += '<div class="dir-list">' +
            (myNotifs.length === 0
              ? '<div style="padding:32px;text-align:center;color:var(--text-soft)">Пока нет уведомлений о поездках.</div>'
              : myNotifs.map((n) => '<div class="dir-item"><div><div style="font-weight:600;font-size:14px">' + esc(n.title) + '</div><div class="card-desc">' + esc(n.message) + '</div></div><div class="mono" style="font-size:11px;color:var(--text-soft);white-space:nowrap">' + new Date(n.createdAt).toLocaleString('ru-RU') + '</div></div>').join('')) +
          '</div>';
        } else {
          html += '<form id="profile-form" class="card" style="padding:22px;max-width:640px;gap:14px">' +
            '<h3 style="margin:0;font-size:16px">Персональные данные и региональная валюта</h3>' +
            '<div class="grid-2">' +
              '<div><label class="field-label">ФИО</label><input class="input" name="fullName" required value="' + esc(me.fullName) + '" /></div>' +
              '<div><label class="field-label">Страна (меняет валюту)</label><select class="select" name="countryCode">' + RESIDENCE_COUNTRIES.map((c) => '<option value="' + c.code + '"' + (me.countryCode === c.code ? ' selected' : '') + '>' + esc(c.name) + ' (' + esc(c.currencyCode) + ')</option>').join('') + '</select></div>' +
              '<div><label class="field-label">Телефон</label><input class="input" name="phone" value="' + esc(me.phone || '') + '" /></div>' +
              '<div><label class="field-label">Загранпаспорт</label><input class="input mono" name="passportNumber" value="' + esc(me.passportNumber || '') + '" /></div>' +
            '</div>' +
            '<div><button type="submit" class="btn btn-primary">Сохранить изменения</button></div>' +
          '</form>';
        }
        html += '</div></section>';
        return html;
      }

      function renderManagerPage(me) {
        if (!me || me.role !== 'manager') {
          return renderControlStrip(me) + '<section class="section"><div class="container"><div class="card" style="padding:48px;text-align:center;max-width:560px;margin:0 auto;gap:14px">' +
            '<h1 class="font-display" style="margin:0;font-size:32px">Панель продаж менеджера</h1>' +
            '<p class="card-desc">Доступ открыт для аккаунта с ролью менеджера. При первой регистрации отметьте «Создать аккаунт менеджера по продажам».</p>' +
            '<div><button class="btn btn-primary" data-action="open-auth" data-mode="register">Войти / Зарегистрироваться</button></div>' +
          '</div></div></section>';
        }
        const paid = dbState.bookings.filter((b) => b.paymentStatus === 'paid');
        const revUsd = paid.reduce((s, b) => s + b.totalAmountUsd, 0);
        const luxCount = dbState.bookings.filter((b) => b.cabinClass === 'luxury').length;
        const ecoCount = dbState.bookings.filter((b) => b.cabinClass === 'economy').length;

        const threadMap = new Map();
        for (const msg of dbState.chatMessages) threadMap.set(msg.clientUid, msg);
        const threads = Array.from(threadMap.entries());
        if (!ui.activeChatClientUid && threads.length > 0) ui.activeChatClientUid = threads[0][0];

        let html = '<section class="section"><div class="container" style="display:flex;flex-direction:column;gap:24px">';
        html += '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-end;gap:14px;border-bottom:1px solid var(--border);padding-bottom:18px">' +
          '<div><div class="section-kicker">Панель управления продажами · Менеджер</div><h1 class="font-display" style="margin:4px 0 0;font-size:34px">Операционный центр агентства</h1></div>' +
          '<a class="btn btn-subtle" href="index.html">На главную</a>' +
        '</div>';

        html += '<div class="kpi-grid">' +
          '<div class="kpi-card"><div class="section-kicker">Выручка (USD экв.)</div><div class="mono" style="font-size:24px;font-weight:700;margin-top:4px">$' + revUsd.toLocaleString('ru-RU') + '</div></div>' +
          '<div class="kpi-card"><div class="section-kicker">Бронирований</div><div class="mono" style="font-size:24px;font-weight:700;margin-top:4px">' + dbState.bookings.length + '</div></div>' +
          '<div class="kpi-card"><div class="section-kicker">Оплачено онлайн</div><div class="mono" style="font-size:24px;font-weight:700;margin-top:4px;color:var(--success)">' + paid.length + '</div></div>' +
          '<div class="kpi-card"><div class="section-kicker">Люкс / Эконом</div><div class="mono" style="font-size:24px;font-weight:700;margin-top:4px">' + luxCount + ' / ' + ecoCount + '</div></div>' +
          '<div class="kpi-card"><div class="section-kicker">Пользователей</div><div class="mono" style="font-size:24px;font-weight:700;margin-top:4px">' + dbState.users.length + '</div></div>' +
        '</div>';

        html += '<div class="tab-row">' +
          '<button class="' + (ui.managerTab === 'orders' ? 'active' : '') + '" data-action="mgr-tab" data-tab="orders">Заказы и статусы</button>' +
          '<button class="' + (ui.managerTab === 'chat' ? 'active' : '') + '" data-action="mgr-tab" data-tab="chat">Чаты с клиентами (' + threads.length + ')</button>' +
          '<button class="' + (ui.managerTab === 'catalog' ? 'active' : '') + '" data-action="mgr-tab" data-tab="catalog">Добавить тур / поезд</button>' +
          '<button class="' + (ui.managerTab === 'clients' ? 'active' : '') + '" data-action="mgr-tab" data-tab="clients">Клиенты и роли</button>' +
        '</div>';

        if (ui.managerTab === 'orders') {
          html += '<div class="table-wrap"><table><thead><tr><th>Код</th><th>Клиент</th><th>Маршрут</th><th>Сумма</th><th>Оплата</th><th>Статус поездки</th></tr></thead><tbody>' +
            (dbState.bookings.length === 0
              ? '<tr><td colspan="6" style="text-align:center;color:var(--text-soft);padding:28px">Бронирований пока нет.</td></tr>'
              : dbState.bookings.map((b) => {
                  const cl = dbState.users.find((u) => u.uid === b.userUid);
                  return '<tr><td class="mono" style="font-weight:700">' + esc(b.bookingCode) + '</td>' +
                    '<td><div>' + esc(cl?.fullName || b.passengerNames) + '</div><div style="font-size:11px;color:var(--text-soft)">' + esc(cl?.email || '') + '</div></td>' +
                    '<td><div>' + esc(b.itemTitle) + '</div><div style="font-size:11px;color:var(--text-soft)">' + (b.cabinClass === 'luxury' ? 'Люкс' : 'Эконом') + ' · ' + b.passengersCount + ' чел.</div></td>' +
                    '<td class="mono" style="font-weight:700">' + formatMoney(b.totalAmountLocal, b.currencyCode) + '</td>' +
                    '<td style="font-size:12px;font-weight:600;color:' + (b.paymentStatus === 'paid' ? 'var(--success)' : 'var(--warn)') + '">' + (b.paymentStatus === 'paid' ? 'Оплачено' : 'Ожидает') + '</td>' +
                    '<td><select class="select mgr-status-select" data-id="' + b.id + '" style="padding:6px 8px;font-size:12px">' +
                      Object.entries(STATUS_LABELS).map(([val, lbl]) => '<option value="' + val + '"' + (b.status === val ? ' selected' : '') + '>' + esc(lbl) + '</option>').join('') +
                    '</select></td></tr>';
                }).join('')) +
          '</tbody></table></div>';
        } else if (ui.managerTab === 'chat') {
          const activeMsgs = dbState.chatMessages.filter((m) => m.clientUid === ui.activeChatClientUid);
          html += '<div class="grid-2">' +
            '<div class="dir-list">' +
              (threads.length === 0 ? '<div style="padding:24px;color:var(--text-soft)">Пока нет диалогов.</div>' : threads.map(([uid, last]) => {
                const cl = dbState.users.find((u) => u.uid === uid);
                return '<button data-action="pick-thread" data-uid="' + esc(uid) + '" style="width:100%;text-align:left;background:' + (ui.activeChatClientUid === uid ? 'var(--accent-soft)' : 'transparent') + ';border:0;border-bottom:1px solid var(--border);padding:14px 16px;color:var(--text)">' +
                  '<div style="font-weight:600;font-size:14px">' + esc(cl?.fullName || last.senderName) + '</div>' +
                  '<div style="font-size:12px;color:var(--text-soft);margin-top:3px">' + esc(last.body.slice(0, 70)) + '</div></button>';
              }).join('')) +
            '</div>' +
            '<div class="card" style="justify-content:space-between;min-height:360px">' +
              '<div class="chat-messages">' +
                (activeMsgs.length === 0 ? '<div style="text-align:center;color:var(--text-soft);padding:32px">Выберите диалог слева.</div>' : activeMsgs.map((m) => '<div class="msg-wrap ' + (m.senderRole === 'manager' ? 'me' : 'bot') + '"><div class="msg-sender">' + esc(m.senderName) + '</div><div class="msg-bubble">' + esc(m.body) + '</div></div>').join('')) +
              '</div>' +
              (ui.activeChatClientUid ? '<form id="mgr-chat-form" class="chat-form"><input class="input" name="reply" placeholder="Ответить клиенту..." required /><button type="submit" class="btn btn-primary">Отправить</button></form>' : '') +
            '</div>' +
          '</div>';
        } else if (ui.managerTab === 'catalog') {
          html += '<div class="grid-2">' +
            '<form id="mgr-add-tour" class="card" style="padding:20px;gap:12px"><h3 style="margin:0;font-size:16px">Новый тур в каталог</h3>' +
              '<div><label class="field-label">Страна</label><select class="select" name="countryId">' + dbState.countries.map((c) => '<option value="' + c.id + '">' + esc(c.name) + '</option>').join('') + '</select></div>' +
              '<div><label class="field-label">Название тура</label><input class="input" name="title" required placeholder="Гранд-тур по Альпам" /></div>' +
              '<div class="grid-2"><input class="input" name="departureCity" required value="Москва" /><input class="input" name="destinationCity" required placeholder="Город назначения" /></div>' +
              '<div class="grid-2"><input class="input mono" type="number" name="economyPriceUsd" required value="1250" /><input class="input mono" type="number" name="luxuryPriceUsd" required value="2950" /></div>' +
              '<textarea class="textarea" name="description" rows="2" placeholder="Описание"></textarea><button type="submit" class="btn btn-primary">Опубликовать тур</button></form>' +
            '<form id="mgr-add-train" class="card" style="padding:20px;gap:12px"><h3 style="margin:0;font-size:16px">Новый ж/д маршрут</h3>' +
              '<div><label class="field-label">Страна</label><select class="select" name="countryId">' + dbState.countries.map((c) => '<option value="' + c.id + '">' + esc(c.name) + '</option>').join('') + '</select></div>' +
              '<div class="grid-2"><input class="input mono" name="trainNumber" required value="EXP-701" /><input class="input" name="trainName" required placeholder="Название экспресса" /></div>' +
              '<div class="grid-2"><input class="input" name="departureStation" required placeholder="Станция отпр." /><input class="input" name="arrivalStation" required placeholder="Станция приб." /></div>' +
              '<div class="grid-2"><input class="input mono" type="number" name="economyPriceUsd" required value="95" /><input class="input mono" type="number" name="luxuryPriceUsd" required value="260" /></div>' +
              '<button type="submit" class="btn btn-primary">Добавить поезд</button></form>' +
          '</div>';
        } else {
          html += '<div class="table-wrap"><table><thead><tr><th>Пользователь</th><th>Email / Страна</th><th>Роль</th><th style="text-align:right">Действие</th></tr></thead><tbody>' +
            dbState.users.map((u) => '<tr><td>' + esc(u.fullName) + '</td><td><div>' + esc(u.email) + '</div><div class="mono" style="font-size:11px;color:var(--text-soft)">' + esc(u.countryCode) + ' · ' + esc(u.currencyCode) + '</div></td><td>' + (u.role === 'manager' ? 'Менеджер' : 'Клиент') + '</td><td style="text-align:right">' + (u.uid !== me.uid ? '<button class="btn btn-outline" data-action="toggle-role" data-uid="' + esc(u.uid) + '">' + (u.role === 'manager' ? 'Сделать клиентом' : 'Назначить менеджером') + '</button>' : '') + '</td></tr>').join('') +
          '</tbody></table></div>';
        }
        html += '</div></section>';
        return html;
      }

      function renderApp() {
        const me = currentUser();
        let bodyHtml = '';
        if (PAGE_KEY === 'tours') bodyHtml = renderToursPage(me);
        else if (PAGE_KEY === 'trains') bodyHtml = renderTrainsPage(me);
        else if (PAGE_KEY === 'countries') bodyHtml = renderCountriesPage(me);
        else if (PAGE_KEY === 'reviews') bodyHtml = renderReviewsPage(me);
        else if (PAGE_KEY === 'cabinet') bodyHtml = renderCabinetPage(me);
        else if (PAGE_KEY === 'manager') bodyHtml = renderManagerPage(me);
        else bodyHtml = renderIndex(me);

        const footerHtml = '<footer><div class="container" style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px">' +
          '<div style="display:flex;align-items:center;gap:10px">' + logoSvg() + '<span>© ' + new Date().getFullYear() + ' LEYORA · Бюро путешествий</span></div>' +
          '<div style="display:flex;flex-wrap:wrap;gap:16px">' +
            '<a href="index.html">Главная</a><a href="tours.html">Туры</a><a href="trains.html">Поезда</a><a href="countries.html">Страны и отели</a><a href="reviews.html">Отзывы</a>' +
          '</div>' +
        '</div></footer>';

        document.getElementById('app').innerHTML = renderHeader(me) + '<main>' + bodyHtml + '</main>' + footerHtml;
      }

      function renderModal() {
        const root = document.getElementById('modal-root');
        const m = ui.modal;
        if (!m) { root.innerHTML = ''; return; }
        const me = currentUser();

        if (m.kind === 'auth') {
          const hasMgr = dbState.users.some((u) => u.role === 'manager');
          root.innerHTML = '<div class="modal-backdrop"><div class="modal modal-sm">' +
            '<div class="modal-head"><div><h3>' + (m.mode === 'login' ? 'Вход в кабинет' : 'Регистрация в LEYORA') + '</h3></div><button class="icon-btn" data-action="close-modal">✕</button></div>' +
            '<div class="modal-body">' +
              '<div class="segmented" style="grid-template-columns:1fr 1fr">' +
                '<button class="' + (m.mode === 'login' ? 'active' : '') + '" data-action="switch-auth" data-mode="login">Вход по Email</button>' +
                '<button class="' + (m.mode === 'register' ? 'active' : '') + '" data-action="switch-auth" data-mode="register">Регистрация</button>' +
              '</div>' +
              (m.error ? '<div class="alert-err">' + esc(m.error) + '</div>' : '') +
              '<form id="auth-form" style="display:flex;flex-direction:column;gap:12px">' +
                (m.mode === 'register' ? '<div><label class="field-label">ФИО или имя</label><input class="input" name="fullName" required minlength="2" placeholder="Иванов Алексей" /></div>' : '') +
                '<div><label class="field-label">Электронная почта</label><input class="input" type="email" name="email" required placeholder="traveler@example.com" /></div>' +
                '<div><label class="field-label">Пароль (от 6 символов)</label><input class="input" type="password" name="password" required minlength="6" placeholder="••••••" /></div>' +
                (m.mode === 'register'
                  ? '<div class="grid-2"><div><label class="field-label">Страна и валюта</label><select class="select" name="countryCode">' +
                      RESIDENCE_COUNTRIES.map((c) => '<option value="' + c.code + '"' + (dbState.guestCountryCode === c.code ? ' selected' : '') + '>' + esc(c.name) + ' (' + esc(c.currencyCode) + ')</option>').join('') +
                    '</select></div><div><label class="field-label">Телефон</label><input class="input" name="phone" placeholder="+7 (999) 123-45-67" /></div></div>' +
                    (!hasMgr ? '<label style="display:flex;gap:8px;align-items:flex-start;padding:10px;border-radius:8px;background:var(--accent-soft);font-size:12px;cursor:pointer"><input type="checkbox" name="claimManager" /><span><strong>Создать аккаунт менеджера по продажам</strong> (откроет Панель продаж)</span></label>' : '')
                  : '') +
                '<button type="submit" class="btn btn-primary" style="width:100%">' + (m.mode === 'login' ? 'Войти в аккаунт' : 'Зарегистрироваться и войти') + '</button>' +
              '</form>' +
            '</div>' +
          '</div></div>';
          return;
        }

        if (m.kind === 'booking') {
          const curCode = m.existingBooking ? m.existingBooking.currencyCode : activeCurrencyCode();
          if (m.step === 'booking') {
            const unitUsd = m.cabinClass === 'luxury' ? m.item.luxuryPriceUsd : m.item.economyPriceUsd;
            const totalLocal = convertUsd(unitUsd * m.passengersCount, curCode);
            const countryHotels = m.bookingType === 'tour' ? dbState.hotels.filter((h) => h.countryId === m.item.countryId) : [];
            const hotelOptions = countryHotels.length > 0 ? countryHotels : dbState.hotels;
            root.innerHTML = '<div class="modal-backdrop"><div class="modal">' +
              '<div class="modal-head"><div><h3>Оформление путёвки и билетов</h3><div style="font-size:12px;color:var(--text-soft)">' + esc(m.bookingType === 'tour' ? m.item.title : m.item.trainName) + '</div></div><button class="icon-btn" data-action="close-modal">✕</button></div>' +
              '<form id="booking-form" class="modal-body">' +
                (m.error ? '<div class="alert-err">' + esc(m.error) + '</div>' : '') +
                '<div class="grid-2">' +
                  '<button type="button" data-action="set-modal-cabin" data-cls="economy" class="cabin-box" style="text-align:left;border-color:' + (m.cabinClass === 'economy' ? 'var(--accent)' : 'var(--border)') + '"><div style="display:flex;justify-content:space-between;width:100%;font-weight:700"><span>Эконом-класс</span><span class="mono" style="color:var(--accent)">' + formatUsd(m.item.economyPriceUsd, curCode) + '</span></div><div style="font-size:11px;color:var(--text-soft)">' + esc(m.item.economyPerks) + '</div></button>' +
                  '<button type="button" data-action="set-modal-cabin" data-cls="luxury" class="cabin-box" style="text-align:left;border-color:' + (m.cabinClass === 'luxury' ? 'var(--accent)' : 'var(--border)') + '"><div style="display:flex;justify-content:space-between;width:100%;font-weight:700"><span>Люкс-класс</span><span class="mono" style="color:var(--accent)">' + formatUsd(m.item.luxuryPriceUsd, curCode) + '</span></div><div style="font-size:11px;color:var(--text-soft)">' + esc(m.item.luxuryPerks) + '</div></button>' +
                '</div>' +
                '<div class="grid-2"><div><label class="field-label">Дата отправления</label><input class="input mono" type="date" name="travelDate" required value="' + esc(m.travelDate) + '" /></div>' +
                '<div><label class="field-label">Пассажиров</label><select class="select mono" id="modal-pax">' + [1,2,3,4,5,6].map((n) => '<option value="' + n + '"' + (m.passengersCount === n ? ' selected' : '') + '>' + n + '</option>').join('') + '</select></div></div>' +
                (m.bookingType === 'tour' ? '<div><label class="field-label">Отель размещения</label><select class="select" name="hotelId">' + hotelOptions.map((h) => '<option value="' + h.id + '"' + (m.hotelId === h.id ? ' selected' : '') + '>' + esc(h.name) + ' (' + h.stars + '★)</option>').join('') + '</select></div>' : '') +
                '<div><label class="field-label">ФИО пассажиров</label><input class="input" name="passengerNames" required value="' + esc(m.passengerNames || me?.fullName || '') + '" placeholder="Иванов Алексей" /></div>' +
                '<div style="display:flex;justify-content:space-between;align-items:center;border-top:1px solid var(--border);padding-top:14px">' +
                  '<div><div class="section-kicker">Итого к оплате (' + curCode + ')</div><div class="mono" style="font-size:22px;font-weight:700">' + formatMoney(totalLocal, curCode) + '</div></div>' +
                  '<button type="submit" class="btn btn-primary">' + (me ? 'Перейти к оплате' : 'Войти и продолжить') + '</button>' +
                '</div>' +
              '</form>' +
            '</div></div>';
          } else if (m.step === 'payment') {
            const b = m.existingBooking;
            root.innerHTML = '<div class="modal-backdrop"><div class="modal">' +
              '<div class="modal-head"><div><h3>Безопасный платёжный шлюз</h3><div style="font-size:12px;color:var(--text-soft)">Заказ ' + esc(b.bookingCode) + '</div></div><button class="icon-btn" data-action="close-modal">✕</button></div>' +
              '<form id="payment-form" class="modal-body">' +
                (m.error ? '<div class="alert-err">' + esc(m.error) + '</div>' : '') +
                '<div style="display:flex;justify-content:space-between;padding:14px;background:var(--bg);border:1px solid var(--border);border-radius:10px">' +
                  '<div><div style="font-size:12px;color:var(--text-soft)">Бронь <span class="mono">' + esc(b.bookingCode) + '</span></div><div style="font-weight:600">' + (b.cabinClass === 'luxury' ? 'Люкс' : 'Эконом') + ' · Пассажиров: ' + b.passengersCount + '</div></div>' +
                  '<div style="text-align:right"><div style="font-size:12px;color:var(--text-soft)">К оплате</div><div class="mono" style="font-size:20px;font-weight:700">' + formatMoney(b.totalAmountLocal, b.currencyCode) + '</div></div>' +
                '</div>' +
                '<div class="segmented">' +
                  '<button type="button" data-action="set-pay-method" data-val="card" class="' + (m.payMethod === 'card' ? 'active' : '') + '">Карта</button>' +
                  '<button type="button" data-action="set-pay-method" data-val="sbp" class="' + (m.payMethod === 'sbp' ? 'active' : '') + '">СБП / QR</button>' +
                  '<button type="button" data-action="set-pay-method" data-val="corporate" class="' + (m.payMethod === 'corporate' ? 'active' : '') + '">Счёт ЮЛ</button>' +
                '</div>' +
                (m.payMethod === 'card'
                  ? '<div><div style="display:flex;justify-content:space-between;margin-bottom:5px"><label class="field-label" style="margin:0">Номер карты (МИР / Visa / Mastercard)</label><button type="button" data-action="fill-test-card" style="background:none;border:0;color:var(--accent);font-size:11px;font-weight:600;padding:0">Подставить тестовую карту</button></div><input class="input mono" id="pay-card" required value="' + esc(m.cardNumber || '') + '" placeholder="2200 7007 0000 0002" /></div>' +
                    '<div class="grid-2"><div><label class="field-label">Срок (ММ/ГГ)</label><input class="input mono" id="pay-exp" required value="' + esc(m.cardExpiry || '') + '" placeholder="09/29" /></div><div><label class="field-label">CVC / CVV</label><input class="input mono" id="pay-cvc" type="password" maxlength="4" required value="' + esc(m.cardCvc || '') + '" placeholder="777" /></div></div>' +
                    '<div><label class="field-label">Имя держателя</label><input class="input mono" id="pay-holder" required value="' + esc(m.cardHolder || (me?.fullName || '').toUpperCase()) + '" placeholder="ALEXEY IVANOV" /></div>'
                  : m.payMethod === 'sbp'
                  ? '<div style="padding:20px;border:1px solid var(--border);border-radius:10px;text-align:center"><div style="font-weight:600">Мгновенный платёж через СБП</div><div class="card-desc" style="margin-top:4px">Без комиссии</div></div>'
                  : '<div style="padding:16px;border:1px solid var(--border);border-radius:10px;font-size:13px;color:var(--text-muted)">Оплата по корпоративному депозиту компании.</div>') +
                '<div style="display:flex;justify-content:flex-end;border-top:1px solid var(--border);padding-top:14px">' +
                  '<button type="submit" class="btn btn-success">Оплатить ' + formatMoney(b.totalAmountLocal, b.currencyCode) + '</button>' +
                '</div>' +
              '</form>' +
            '</div></div>';
          } else {
            const b = m.existingBooking;
            root.innerHTML = '<div class="modal-backdrop"><div class="modal modal-sm">' +
              '<div class="modal-head"><h3>Путёвка оплачена</h3><button class="icon-btn" data-action="close-modal">✕</button></div>' +
              '<div class="modal-body" style="text-align:center">' +
                '<div style="font-size:34px;color:var(--success)">✓</div>' +
                '<h4 style="margin:0;font-size:20px">Заказ ' + esc(b.bookingCode) + ' подтверждён</h4>' +
                '<div class="card-desc">Транзакция <span class="mono">' + esc(b.payment.gatewayTxId) + '</span> успешна.</div>' +
                '<a class="btn btn-primary" href="cabinet.html">Перейти в кабинет</a>' +
              '</div>' +
            '</div></div>';
          }
          return;
        }

        if (m.kind === 'review') {
          root.innerHTML = '<div class="modal-backdrop"><div class="modal modal-sm">' +
            '<div class="modal-head"><h3>Отзыв о путешествии</h3><button class="icon-btn" data-action="close-modal">✕</button></div>' +
            '<form id="review-form" class="modal-body">' +
              (m.error ? '<div class="alert-err">' + esc(m.error) + '</div>' : '') +
              '<div><label class="field-label">Тур или ж/д маршрут</label><select class="select" name="targetKey">' +
                dbState.tours.map((t) => '<option value="tour:' + t.id + '">Тур · ' + esc(t.title) + '</option>').join('') +
                dbState.trains.map((tr) => '<option value="train:' + tr.id + '">Поезд · ' + esc(tr.trainName) + '</option>').join('') +
              '</select></div>' +
              '<div class="grid-2"><div><label class="field-label">Оценка</label><select class="select" name="rating"><option value="5">5 ★</option><option value="4">4 ★</option><option value="3">3 ★</option><option value="2">2 ★</option><option value="1">1 ★</option></select></div>' +
              '<div><label class="field-label">Класс</label><select class="select" name="tripClass"><option value="economy">Эконом</option><option value="luxury">Люкс</option></select></div></div>' +
              '<div><label class="field-label">Заголовок</label><input class="input" name="title" required minlength="3" placeholder="Впечатление о маршруте" /></div>' +
              '<div><label class="field-label">Комментарий</label><textarea class="textarea" name="comment" rows="3" required minlength="10" placeholder="Расскажите о поездке..."></textarea></div>' +
              '<div style="display:flex;justify-content:flex-end;gap:8px"><button type="button" class="btn btn-subtle" data-action="close-modal">Отмена</button><button type="submit" class="btn btn-primary">Опубликовать</button></div>' +
            '</form>' +
          '</div></div>';
        }
      }

      function renderChat() {
        const root = document.getElementById('chat-root');
        if (!ui.chatOpen) {
          root.innerHTML = '<button class="btn btn-dark chat-fab" data-action="open-chat">💬 Чат с менеджером</button>';
          return;
        }
        const me = currentUser();
        const msgs = me ? dbState.chatMessages.filter((m) => m.clientUid === me.uid) : [];
        let inner = '';
        if (!me) {
          inner = '<div style="padding:24px;text-align:center;display:flex;flex-direction:column;gap:14px">' +
            '<p class="card-desc">Войдите или зарегистрируйтесь, чтобы задать вопрос помощнику LEYORA по турам, поездам, визам и оплате.</p>' +
            '<div style="display:flex;gap:10px;justify-content:center"><button class="btn btn-primary" data-action="open-auth" data-mode="login">Войти</button><button class="btn btn-subtle" data-action="open-auth" data-mode="register">Регистрация</button></div>' +
          '</div>';
        } else {
          inner = '<div class="chat-messages" id="chat-scroll">' +
            (msgs.length === 0
              ? '<div style="display:flex;flex-direction:column;gap:8px;padding:8px 0"><div style="font-size:12px;color:var(--text-soft);text-align:center">Задайте вопрос — помощник LEYORA ответит сразу по базе туров и поездов.</div>' +
                '<button class="btn btn-outline" style="justify-content:flex-start;font-size:12px;white-space:normal;text-align:left" data-action="quick-chat" data-q="Какие туры и цены сейчас доступны?">Какие туры и цены сейчас доступны?</button>' +
                '<button class="btn btn-outline" style="justify-content:flex-start;font-size:12px;white-space:normal;text-align:left" data-action="quick-chat" data-q="Расскажите о поездах и классах">Расскажите о поездах и классах</button>' +
                '<button class="btn btn-outline" style="justify-content:flex-start;font-size:12px;white-space:normal;text-align:left" data-action="quick-chat" data-q="Какие способы оплаты и визовые правила?">Какие способы оплаты и визовые правила?</button></div>'
              : msgs.map((m) => '<div class="msg-wrap ' + (m.senderRole === 'client' ? 'me' : 'bot') + '"><div class="msg-sender">' + (m.senderRole === 'client' ? 'Вы' : esc(m.senderName)) + '</div><div class="msg-bubble">' + esc(m.body) + '</div></div>').join('')) +
          '</div><form id="chat-form" class="chat-form"><input class="input" name="body" required placeholder="Спросить о туре, поезде, визе..." /><button type="submit" class="btn btn-primary">➤</button></form>';
        }
        root.innerHTML = '<div class="chat-drawer">' +
          '<div class="chat-head"><div><div style="font-size:14px;font-weight:600">Помощник и поддержка LEYORA</div><div style="font-size:11px;color:#cbd5e1">' + (me ? 'Дежурный помощник LEYORA онлайн' : 'Войдите для начала диалога') + '</div></div>' +
          '<button class="icon-btn" style="color:#fff" data-action="close-chat">✕</button></div>' + inner + '</div>';
        const sc = document.getElementById('chat-scroll');
        if (sc) sc.scrollTop = sc.scrollHeight;
      }

      function renderToast() {
        const root = document.getElementById('toast-root');
        if (!ui.toast) { root.innerHTML = ''; return; }
        root.innerHTML = '<div class="toast"><div><div style="font-size:12px;font-weight:700;color:var(--accent)">' + esc(ui.toast.title) + '</div><div class="card-desc" style="margin-top:4px">' + esc(ui.toast.message) + '</div></div><button class="icon-btn" data-action="dismiss-toast">✕</button></div>';
      }

      function renderAll() { renderApp(); renderModal(); renderChat(); renderToast(); }

      function sendChatFromClient(body) {
        const me = currentUser();
        if (!me || !body.trim()) return;
        const text = body.trim();
        dbState.chatMessages.push({
          id: Date.now() + Math.floor(Math.random() * 1000),
          clientUid: me.uid,
          senderUid: me.uid,
          senderName: me.fullName || me.email,
          senderRole: 'client',
          body: text,
          createdAt: new Date().toISOString(),
        });
        dbState.chatMessages.push({
          id: Date.now() + 1 + Math.floor(Math.random() * 1000),
          clientUid: me.uid,
          senderUid: 'leyora-assistant',
          senderName: 'Помощник LEYORA',
          senderRole: 'manager',
          body: generateAssistantReply(text, me.currencyCode),
          createdAt: new Date().toISOString(),
        });
        saveState();
        renderChat();
      }

      document.addEventListener('input', (e) => {
        if (e.target.id === 'search-input') {
          ui.searchQuery = e.target.value;
          const pos = e.target.selectionStart;
          renderApp();
          const el = document.getElementById('search-input');
          if (el) { el.focus(); el.setSelectionRange(pos, pos); }
        } else if (e.target.id === 'pay-card') {
          const digits = e.target.value.replace(/\D/g, '').slice(0, 16);
          e.target.value = digits.replace(/(\d{4})(?=\d)/g, '$1 ');
          if (ui.modal) ui.modal.cardNumber = e.target.value;
        } else if (e.target.id === 'pay-exp') {
          const digits = e.target.value.replace(/\D/g, '').slice(0, 4);
          e.target.value = digits.length >= 3 ? digits.slice(0, 2) + '/' + digits.slice(2) : digits;
          if (ui.modal) ui.modal.cardExpiry = e.target.value;
        }
      });

      document.addEventListener('change', (e) => {
        if (e.target.id === 'country-select') { ui.selectedCountryId = e.target.value; renderApp(); }
        else if (e.target.id === 'cabin-select') { ui.cabinFocus = e.target.value; renderApp(); }
        else if (e.target.id === 'guest-currency-select') {
          const code = e.target.value;
          const me = currentUser();
          const cur = currencyForCountry(code);
          if (me) { me.countryCode = code; me.currencyCode = cur.code; }
          else { dbState.guestCountryCode = code; }
          saveState(); renderApp();
        } else if (e.target.id === 'modal-pax' && ui.modal && ui.modal.kind === 'booking') {
          ui.modal.passengersCount = Number(e.target.value) || 1; renderModal();
        } else if (e.target.classList.contains('mgr-status-select')) {
          const b = dbState.bookings.find((x) => x.id === Number(e.target.dataset.id));
          if (b) {
            b.status = e.target.value; saveState();
            pushNotif(b.userUid, b.id, 'Статус поездки: ' + (STATUS_LABELS[b.status] || b.status), 'Заказ ' + b.bookingCode + ' обновлён.');
            renderApp();
          }
        }
      });

      document.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-action]');
        if (!btn) return;
        const act = btn.dataset.action;

        if (act === 'set-transport') { ui.transportFilter = btn.dataset.val; renderApp(); }
        else if (act === 'cab-tab') {
          ui.cabinetTab = btn.dataset.tab;
          const me = currentUser();
          if (ui.cabinetTab === 'notifications' && me) { dbState.notifications.forEach((n) => { if (n.userUid === me.uid) n.isRead = true; }); saveState(); }
          renderApp();
        }
        else if (act === 'mgr-tab') { ui.managerTab = btn.dataset.tab; renderApp(); }
        else if (act === 'pick-thread') { ui.activeChatClientUid = btn.dataset.uid; renderApp(); }
        else if (act === 'toggle-role') {
          const t = dbState.users.find((u) => u.uid === btn.dataset.uid);
          if (t) { t.role = t.role === 'manager' ? 'client' : 'manager'; saveState(); renderApp(); }
        }
        else if (act === 'toggle-theme') { dbState.theme = dbState.theme === 'dark' ? 'light' : 'dark'; applyTheme(); saveState(); renderApp(); }
        else if (act === 'logout') { dbState.currentUserUid = null; saveState(); renderAll(); }
        else if (act === 'open-auth') { ui.modal = { kind: 'auth', mode: btn.dataset.mode || 'login', error: '' }; renderModal(); }
        else if (act === 'switch-auth') { ui.modal = { kind: 'auth', mode: btn.dataset.mode, error: '' }; renderModal(); }
        else if (act === 'close-modal') { ui.modal = null; renderModal(); }
        else if (act === 'open-review') { ui.modal = { kind: 'review', error: '' }; renderModal(); }
        else if (act === 'open-chat') { ui.chatOpen = true; renderChat(); }
        else if (act === 'close-chat') { ui.chatOpen = false; renderChat(); }
        else if (act === 'dismiss-toast') { ui.toast = null; renderToast(); }
        else if (act === 'quick-chat') { sendChatFromClient(btn.dataset.q); }
        else if (act === 'book-tour' || act === 'book-train') {
          const id = Number(btn.dataset.id);
          const isTour = act === 'book-tour';
          const item = isTour ? dbState.tours.find((t) => t.id === id) : dbState.trains.find((t) => t.id === id);
          if (!item) return;
          const me = currentUser();
          ui.modal = {
            kind: 'booking', step: 'booking', bookingType: isTour ? 'tour' : 'train', item,
            cabinClass: btn.dataset.cls || 'economy', passengersCount: 1, travelDate: item.departureDate,
            hotelId: isTour ? item.hotelId : null, passengerNames: me ? me.fullName : '', payMethod: 'card', error: '',
          };
          renderModal();
        }
        else if (act === 'pay-existing') {
          const b = dbState.bookings.find((x) => x.id === Number(btn.dataset.id));
          if (!b) return;
          ui.modal = { kind: 'booking', step: 'payment', existingBooking: b, payMethod: 'card', error: '' };
          renderModal();
        }
        else if (act === 'set-modal-cabin' && ui.modal && ui.modal.kind === 'booking') { ui.modal.cabinClass = btn.dataset.cls; renderModal(); }
        else if (act === 'set-pay-method' && ui.modal && ui.modal.kind === 'booking') { ui.modal.payMethod = btn.dataset.val; ui.modal.error = ''; renderModal(); }
        else if (act === 'fill-test-card' && ui.modal && ui.modal.kind === 'booking') {
          const me = currentUser();
          ui.modal.cardNumber = '2200 7007 0000 0002'; ui.modal.cardExpiry = '09/29'; ui.modal.cardCvc = '777';
          ui.modal.cardHolder = (me?.fullName || 'ALEXEY IVANOV').toUpperCase(); ui.modal.error = '';
          renderModal();
        }
      });

      document.addEventListener('submit', (e) => {
        e.preventDefault();
        const form = e.target;

        if (form.id === 'auth-form') {
          const fd = new FormData(form);
          const email = String(fd.get('email') || '').trim().toLowerCase();
          const password = String(fd.get('password') || '');
          if (ui.modal.mode === 'register') {
            const fullName = String(fd.get('fullName') || '').trim();
            const countryCode = String(fd.get('countryCode') || 'RU');
            const phone = String(fd.get('phone') || '').trim();
            const claimManager = fd.get('claimManager') === 'on';
            if (dbState.users.some((u) => u.email === email)) {
              ui.modal.error = 'Пользователь с таким email уже зарегистрирован.'; renderModal(); return;
            }
            const hasMgr = dbState.users.some((u) => u.role === 'manager');
            const cur = currencyForCountry(countryCode);
            const newUser = {
              uid: 'loc-' + Date.now(), email, fullName, phone, countryCode, currencyCode: cur.code,
              passportNumber: '', passwordHash: simpleHash(email + ':' + password),
              role: (!hasMgr && claimManager) || email === 'radaibragim777@gmail.com' ? 'manager' : 'client',
            };
            dbState.users.push(newUser);
            dbState.currentUserUid = newUser.uid;
            saveState(); ui.modal = null;
            showToast('Добро пожаловать в LEYORA', 'Вы зарегистрированы (' + cur.code + ').');
            renderAll();
          } else {
            const found = dbState.users.find((u) => u.email === email);
            if (!found || found.passwordHash !== simpleHash(email + ':' + password)) {
              ui.modal.error = 'Неверный email или пароль.'; renderModal(); return;
            }
            dbState.currentUserUid = found.uid; saveState(); ui.modal = null; renderAll();
          }
          return;
        }

        if (form.id === 'booking-form') {
          const me = currentUser();
          if (!me) { ui.modal = { kind: 'auth', mode: 'login', error: 'Войдите для оформления заказа.' }; renderModal(); return; }
          const fd = new FormData(form);
          const m = ui.modal;
          const pax = m.passengersCount || 1;
          const avail = m.cabinClass === 'luxury' ? m.item.luxurySeats : m.item.economySeats;
          if (avail < pax) { m.error = 'Недостаточно свободных мест (' + avail + ').'; renderModal(); return; }
          if (m.cabinClass === 'luxury') m.item.luxurySeats -= pax; else m.item.economySeats -= pax;
          const unitUsd = m.cabinClass === 'luxury' ? m.item.luxuryPriceUsd : m.item.economyPriceUsd;
          const totalUsd = unitUsd * pax;
          const curCode = me.currencyCode;
          const bookingCode = 'MRD-' + new Date().getFullYear() + '-' + (1000 + Math.floor(Math.random() * 8999));
          const title = m.bookingType === 'tour' ? m.item.title : m.item.trainName + ' (' + m.item.departureStation + ' — ' + m.item.arrivalStation + ')';
          const newBooking = {
            id: Date.now(), bookingCode, userUid: me.uid, bookingType: m.bookingType, itemTitle: title,
            cabinClass: m.cabinClass, passengersCount: pax, passengerNames: String(fd.get('passengerNames') || me.fullName).trim(),
            travelDate: String(fd.get('travelDate') || m.item.departureDate), currencyCode: curCode,
            totalAmountUsd: totalUsd, totalAmountLocal: convertUsd(totalUsd, curCode), status: 'pending', paymentStatus: 'unpaid', payment: null,
          };
          dbState.bookings.unshift(newBooking); saveState();
          pushNotif(me.uid, newBooking.id, 'Бронь ' + bookingCode + ' создана', title + ' · Ожидает оплаты.');
          ui.modal = { kind: 'booking', step: 'payment', existingBooking: newBooking, payMethod: 'card', error: '' };
          renderAll(); return;
        }

        if (form.id === 'payment-form') {
          const m = ui.modal; const b = m.existingBooking; const me = currentUser();
          let cardLast4 = ''; let cardBrand = m.payMethod === 'sbp' ? 'СБП / Быстрый платёж' : 'Корпоративный счёт';
          if (m.payMethod === 'card') {
            const digits = (document.getElementById('pay-card')?.value || '').replace(/\D/g, '');
            const exp = (document.getElementById('pay-exp')?.value || '').trim();
            const cvc = (document.getElementById('pay-cvc')?.value || '').replace(/\D/g, '');
            const holder = (document.getElementById('pay-holder')?.value || '').trim();
            if (!isValidLuhn(digits)) { m.error = 'Неверный номер карты. Нажмите «Подставить тестовую карту» (2200 7007 0000 0002).'; renderModal(); return; }
            if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(exp)) { m.error = 'Укажите срок ММ/ГГ (месяц 01–12).'; renderModal(); return; }
            if (cvc.length < 3) { m.error = 'Некорректный CVC/CVV.'; renderModal(); return; }
            if (holder.length < 2) { m.error = 'Укажите имя держателя карты.'; renderModal(); return; }
            cardLast4 = digits.slice(-4); cardBrand = detectCardBrand(digits);
          }
          const txId = 'GW-' + Math.random().toString(16).slice(2, 10).toUpperCase();
          b.paymentStatus = 'paid'; b.status = 'confirmed';
          b.payment = { gatewayTxId: txId, method: m.payMethod, cardLast4, cardBrand };
          saveState();
          if (me) pushNotif(me.uid, b.id, 'Оплата ' + b.bookingCode + ' прошла успешно', 'Транзакция ' + txId + ' подтверждена.');
          m.step = 'done'; renderAll(); return;
        }

        if (form.id === 'review-form') {
          const me = currentUser();
          if (!me) { ui.modal = { kind: 'auth', mode: 'login', error: 'Войдите для публикации отзыва.' }; renderModal(); return; }
          const fd = new FormData(form);
          const [kind, idStr] = String(fd.get('targetKey') || '').split(':');
          dbState.reviews.unshift({
            id: Date.now(), tourId: kind === 'tour' ? Number(idStr) : null, trainId: kind === 'train' ? Number(idStr) : null,
            rating: Number(fd.get('rating') || 5), title: String(fd.get('title') || '').trim(),
            comment: String(fd.get('comment') || '').trim(), tripClass: String(fd.get('tripClass') || 'economy'),
            authorName: me.fullName || me.email, authorCountry: me.countryCode, createdAt: new Date().toISOString(),
          });
          saveState(); ui.modal = null; showToast('Отзыв опубликован', 'Спасибо за оценку!'); renderAll(); return;
        }

        if (form.id === 'chat-form') { sendChatFromClient(String(new FormData(form).get('body') || '')); return; }

        if (form.id === 'profile-form') {
          const me = currentUser(); if (!me) return;
          const fd = new FormData(form);
          me.fullName = String(fd.get('fullName') || me.fullName).trim();
          me.countryCode = String(fd.get('countryCode') || me.countryCode);
          me.currencyCode = currencyForCountry(me.countryCode).code;
          me.phone = String(fd.get('phone') || '').trim();
          me.passportNumber = String(fd.get('passportNumber') || '').trim();
          saveState(); showToast('Профиль обновлён', 'Валюта: ' + me.currencyCode + '.'); renderAll(); return;
        }

        if (form.id === 'mgr-chat-form') {
          const me = currentUser(); const body = String(new FormData(form).get('reply') || '').trim();
          if (me && body && ui.activeChatClientUid) {
            dbState.chatMessages.push({
              id: Date.now(), clientUid: ui.activeChatClientUid, senderUid: me.uid,
              senderName: me.fullName || 'Менеджер', senderRole: 'manager', body, createdAt: new Date().toISOString(),
            });
            saveState(); renderApp();
          }
          return;
        }

        if (form.id === 'mgr-add-tour') {
          const fd = new FormData(form); const cId = Number(fd.get('countryId'));
          const h = dbState.hotels.find((x) => x.countryId === cId) || dbState.hotels[0];
          dbState.tours.push({
            id: Date.now(), countryId: cId, hotelId: h?.id || null,
            title: String(fd.get('title')).trim(), departureCity: String(fd.get('departureCity')).trim(),
            destinationCity: String(fd.get('destinationCity')).trim(), durationDays: 7, transportType: 'combined',
            economyPriceUsd: Number(fd.get('economyPriceUsd')) || 1200, luxuryPriceUsd: Number(fd.get('luxuryPriceUsd')) || 2800,
            economySeats: 20, luxurySeats: 6, economyPerks: 'Перелёт эконом, проживание, завтраки',
            luxuryPerks: 'Бизнес-класс, люкс 5★, трансфер', departureDate: '2027-02-15',
            imageUrl: '/src/assets/images/hero_travel_horizon_1796037829712.jpg',
            description: String(fd.get('description') || 'Авторский маршрут LEYORA.').trim(),
          });
          saveState(); showToast('Тур добавлен', 'Новый маршрут опубликован.'); renderApp(); return;
        }

        if (form.id === 'mgr-add-train') {
          const fd = new FormData(form);
          dbState.trains.push({
            id: Date.now(), countryId: Number(fd.get('countryId')),
            trainNumber: String(fd.get('trainNumber')).trim(), trainName: String(fd.get('trainName')).trim(),
            departureStation: String(fd.get('departureStation')).trim(), arrivalStation: String(fd.get('arrivalStation')).trim(),
            departureTime: '09:15', arrivalTime: '14:40', durationText: '5ч 25м', departureDate: '2027-02-15',
            economyPriceUsd: Number(fd.get('economyPriceUsd')) || 95, luxuryPriceUsd: Number(fd.get('luxuryPriceUsd')) || 260,
            economySeats: 50, luxurySeats: 12, economyPerks: '2 класс · Wi-Fi, панорамные окна', luxuryPerks: '1 класс Люкс · ужин',
          });
          saveState(); showToast('Поезд добавлен', 'Рейс появился в расписании.'); renderApp();
        }
      });

      renderAll();
    })();
  </script>
</body>
</html>
"""


def main():
    all_images = compress_images()
    if os.path.exists(OUT_DIR):
        shutil.rmtree(OUT_DIR)
    os.makedirs(OUT_DIR, exist_ok=True)

    for page_key, filename, title in PAGES:
        page_imgs = images_for_page(page_key, all_images)
        html = (
            HTML_TEMPLATE.replace("__PAGE_TITLE__", title)
            .replace("__PAGE_KEY_JSON__", json.dumps(page_key, ensure_ascii=False))
            .replace("__IMAGES_JSON__", json.dumps(page_imgs, ensure_ascii=False))
            .replace("__CURRENCIES_JSON__", json.dumps(CURRENCIES, ensure_ascii=False))
            .replace("__RESIDENCE_JSON__", json.dumps(RESIDENCE_COUNTRIES, ensure_ascii=False))
            .replace("__SEED_JSON__", json.dumps(SEED_DATA, ensure_ascii=False))
        )
        out_path = os.path.join(OUT_DIR, filename)
        with open(out_path, "w", encoding="utf-8") as f:
            f.write(html)

    with zipfile.ZipFile(OUT_ZIP, "w", zipfile.ZIP_DEFLATED) as zf:
        for _, filename, _ in PAGES:
            full_path = os.path.join(OUT_DIR, filename)
            zf.write(full_path, f"LEYORA_HTML/{filename}")

    files = sorted(os.listdir(OUT_DIR))
    print(f"Generated {len(files)} HTML-only files in {OUT_DIR}: {files}")
    print(f"Created {OUT_ZIP} ({os.path.getsize(OUT_ZIP)} bytes)")


if __name__ == "__main__":
    main()
