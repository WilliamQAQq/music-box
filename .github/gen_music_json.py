#!/usr/bin/env python3
"""Generate music.json (playlist manifest) by scanning the music/ folder.

Reads audio tags (artist/album/title/genre) when available and assigns curated
style playlist categories. Output: music.json at repo root, used by the web player.

Run: python .github/gen_music_json.py
"""
import base64
import json
import os
import re
import sys
import urllib.parse
import urllib.request

MUSIC_DIR = "music"
OUT = "music.json"
LYRICS_OUT = "lyrics.json"

AUDIO_EXTS = {".mp3", ".m4a", ".aac", ".ogg", ".oga", ".opus", ".wav", ".flac", ".webm"}
IMG_EXTS = {".jpg", ".jpeg", ".png", ".webp", ".gif"}
COVER_NAMES = {"cover", "folder", "album", "albumart", "artwork", "front", "poster"}

# Files without ID3 tags get a manual artist (key = exact filename).
MANUAL_ARTIST = {
    "Francis_Shaw_-_Military_March_(SkySound7.com).mp3": "Francis Shaw",
    "Mandela Catalogue_ Amazing Grace (Full Version).mp3": "Mandela Catalogue",
    "National Anthem- United States - Star Spangled Banner.mp3": "美国国歌",
    "Tchaikovsky Swan Lake Suite, Op. 20a I. Scene Swan Theme. Moderato - Berliner Philharmoniker.mp3": "Pyotr Ilyich Tchaikovsky, Berliner Philharmoniker",
    "United States of America National Anthem (Instrumental).mp3": "美国国歌",
    "Вадим Казаченко - Прощай навеки, последняя любовь.mp3": "Вадим Казаченко",
}

# Curated style playlists mapped by artist name (exact match, case-insensitive).
ARTIST_GENRE = {
    # 1. 黄金年代 · 爵士名伶 (Golden Era Vocal Jazz & Crooners)
    "billie holiday": "黄金年代 · 爵士名伶",
    "chet baker": "黄金年代 · 爵士名伶",
    "dean martin": "黄金年代 · 爵士名伶",
    "dinah washington": "黄金年代 · 爵士名伶",
    "ella fitzgerald": "黄金年代 · 爵士名伶",
    "ella fitzgerald, paul weston and his orchestra": "黄金年代 · 爵士名伶",
    "etta jones": "黄金年代 · 爵士名伶",
    "john coltrane, johnny hartman": "黄金年代 · 爵士名伶",
    "julie london": "黄金年代 · 爵士名伶",
    "louis armstrong": "黄金年代 · 爵士名伶",
    "peggy lee": "黄金年代 · 爵士名伶",

    # 2. 交响爵士 · 浪漫夜曲 (Symphonic & Contemporary Vocal Jazz)
    "laufey, iceland symphony orchestra": "交响爵士 · 浪漫夜曲",
    "laufey": "交响爵士 · 浪漫夜曲",
    "anthony lazaro": "交响爵士 · 浪漫夜曲",

    # 3. 蓝调之音 · 器乐爵士 (Instrumental Jazz, Cool/Hard Bop & Swing)
    "duke ellington, john coltrane": "蓝调之音 · 器乐爵士",
    "glenn miller": "蓝调之音 · 器乐爵士",
    "lester young": "蓝调之音 · 器乐爵士",
    "lester young, oscar peterson trio": "蓝调之音 · 器乐爵士",
    "miles davis, john coltrane, bill evans": "蓝调之音 · 器乐爵士",
    "oliver nelson": "蓝调之音 · 器乐爵士",
    "ryo fukui": "蓝调之音 · 器乐爵士",
    "sidney bechet, muggsy spanier": "蓝调之音 · 器乐爵士",
    "berlioz, ted jasper": "蓝调之音 · 器乐爵士",

    # 4. 灵魂低吟 · 节奏蓝调 (Classic Soul, Blues & R&B)
    "bill withers": "灵魂低吟 · 节奏蓝调",
    "etta james": "灵魂低吟 · 节奏蓝调",
    "james brown": "灵魂低吟 · 节奏蓝调",
    "sam cooke": "灵魂低吟 · 节奏蓝调",
    "william bell": "灵魂低吟 · 节奏蓝调",
    "david tao": "灵魂低吟 · 节奏蓝调",

    # 5. 先锋浪潮 · 独立摇滚 (Chinese Indie Rock, Post-Rock & Synth-Punk)
    "万能青年旅店": "先锋浪潮 · 独立摇滚",
    "no party for cao dong": "先锋浪潮 · 独立摇滚",
    "刺猬hedgehog": "先锋浪潮 · 独立摇滚",
    "回春丹": "先锋浪潮 · 独立摇滚",
    "海龟先生": "先锋浪潮 · 独立摇滚",
    "蛙池": "先锋浪潮 · 独立摇滚",
    "當代電影大師": "先锋浪潮 · 独立摇滚",
    "wang wen": "先锋浪潮 · 独立摇滚",
    "发光曲线": "先锋浪潮 · 独立摇滚",
    "白紙扇（hardcore raver in tears）": "先锋浪潮 · 独立摇滚",
    "快乐老家": "先锋浪潮 · 独立摇滚",
    "vh (vast & hazy)": "先锋浪潮 · 独立摇滚",

    # 6. 赤焰岁月 · 华语摇滚 (Classic Chinese Rock Pioneers)
    "ado": "赤焰岁月 · 华语摇滚",
    "black panther": "赤焰岁月 · 华语摇滚",
    "dou wei": "赤焰岁月 · 华语摇滚",
    "second hand rose": "赤焰岁月 · 华语摇滚",
    "tang dynasty": "赤焰岁月 · 华语摇滚",
    "wang feng": "赤焰岁月 · 华语摇滚",
    "xtx (xie tianxiao)": "赤焰岁月 · 华语摇滚",
    "xu wei": "赤焰岁月 · 华语摇滚",
    "反光镜乐队": "赤焰岁月 · 华语摇滚",
    "崔健": "赤焰岁月 · 华语摇滚",
    "羅大佑": "赤焰岁月 · 华语摇滚",
    "陳明章, 王明輝": "赤焰岁月 · 华语摇滚",

    # 7. 街巷叙事 · 民谣流行 (Mandarin Folk & Pop)
    "暗杠": "街巷叙事 · 民谣流行",
    "一杯陈豆浆": "街巷叙事 · 民谣流行",
    "任浩铭, 黄勇": "街巷叙事 · 民谣流行",
    "вадим казаченко": "街巷叙事 · 民谣流行",

    # 8. 古典沙龙 · 剧场礼乐 (Classical, Tango & Ceremonial)
    "benny martin/the wong janice": "古典沙龙 · 剧场礼乐",
    "carlos gardel": "古典沙龙 · 剧场礼乐",
    "erik satie/philippe entremont": "古典沙龙 · 剧场礼乐",
    "francis shaw": "古典沙龙 · 剧场礼乐",
    "mandela catalogue": "暗夜怪谈 · 模拟恐怖",
    "the caretaker": "暗夜怪谈 · 模拟恐怖",
    "al bowlly, sid phillips": "暗夜怪谈 · 模拟恐怖",
    "al bowlly, ray noble": "暗夜怪谈 · 模拟恐怖",
    "ibm 7094 (max mathews)": "暗夜怪谈 · 模拟恐怖",
    "kane pixels": "暗夜怪谈 · 模拟恐怖",
    "local 58 (kris straub)": "暗夜怪谈 · 模拟恐怖",
    "instupendo": "暗夜怪谈 · 模拟恐怖",
    "a silver mt. zion": "暗夜怪谈 · 模拟恐怖",
    "øneheart, reidenshi": "暗夜怪谈 · 模拟恐怖",
    "akira yamaoka": "暗夜怪谈 · 模拟恐怖",
    "boards of canada": "暗夜怪谈 · 模拟恐怖",
    "the ink spots": "暗夜怪谈 · 模拟恐怖",
    "vera lynn": "暗夜怪谈 · 模拟恐怖",
    "tiny tim": "暗夜怪谈 · 模拟恐怖",
    "patience & prudence": "暗夜怪谈 · 模拟恐怖",
    "grouper": "暗夜怪谈 · 模拟恐怖",
    "pastel ghost": "暗夜怪谈 · 模拟恐怖",
    "lorn": "暗夜怪谈 · 模拟恐怖",
    "北京天使合唱团": "世界民谣 · 万国乡音",
    "eva cassidy": "世界民谣 · 万国乡音",
    "the corries": "世界民谣 · 万国乡音",
    "simon & garfunkel": "世界民谣 · 万国乡音",
    "milva": "世界民谣 · 万国乡音",
    "由紀さおり・安田祥子": "世界民谣 · 万国乡音",
    "youn sun nah (罗玧宣)": "世界民谣 · 万国乡音",
    "yves montand": "世界民谣 · 万国乡音",
    "hermann prey": "世界民谣 · 万国乡音",
    "vicente fernández": "世界民谣 · 万国乡音",
    "compay segundo": "世界民谣 · 万国乡音",
    "the animals": "世界民谣 · 万国乡音",
    "lady gaga, bruno mars": "流金热浪 · 时代新声",
    "rosé, bruno mars": "流金热浪 · 时代新声",
    "billie eilish": "流金热浪 · 时代新声",
    "kendrick lamar, sza": "流金热浪 · 时代新声",
    "alex warren": "流金热浪 · 时代新声",
    "lbi利比": "流金热浪 · 时代新声",
    "吉星出租": "流金热浪 · 时代新声",
    "承桓": "流金热浪 · 时代新声",
    "温奕心": "流金热浪 · 时代新声",
    "张碧晨, 杨坤": "流金热浪 · 时代新声",
    "pyotr leshchenko": "古典沙龙 · 剧场礼乐",
    "the red army choir": "古典沙龙 · 剧场礼乐",
    "юрий щербаков": "古典沙龙 · 剧场礼乐",
    "美国国歌": "古典沙龙 · 剧场礼乐",
    "feodor chaliapin": "古典沙龙 · 剧场礼乐",
    "enrico caruso": "古典沙龙 · 剧场礼乐",
    "enrico caruso, alma gluck": "古典沙龙 · 剧场礼乐",
    "luciano pavarotti": "古典沙龙 · 剧场礼乐",
    "arthur rubinstein": "古典沙龙 · 剧场礼乐",
    "claude debussy": "古典沙龙 · 剧场礼乐",
    "ludwig van beethoven": "古典沙龙 · 剧场礼乐",
    "antonio vivaldi": "古典沙龙 · 剧场礼乐",
    "pyotr ilyich tchaikovsky, berliner philharmoniker": "古典沙龙 · 剧场礼乐",
    "pyotr ilyich tchaikovsky": "古典沙龙 · 剧场礼乐",
    "berliner philharmoniker": "古典沙龙 · 剧场礼乐",

    # 9. 国歌军乐 · 中国 (National Anthems & Military Marches - China)
    "中国人民解放军军乐团": "国歌军乐 · 中国",
    "中央乐团合唱团": "国歌军乐 · 中国",
    "中国人民解放军总政歌舞团": "国歌军乐 · 中国",
    "百代唱片 (pathé records)": "国歌军乐 · 中国",
    "中国人民解放军": "国歌军乐 · 中国",
    "八路军战士合唱团": "国歌军乐 · 中国",
    "粤语合唱团": "国歌军乐 · 中国",

    # 10. 国歌军乐 · 美国 (National Anthems & Military Marches - USA)
    "the united states military ensemble": "国歌军乐 · 美国",
    "john philip sousa": "国歌军乐 · 美国",
    "john philip sousa, mormon tabernacle choir": "国歌军乐 · 美国",
    "the sandpiper chorus": "国歌军乐 · 美国",
    "united states marine band": "国歌军乐 · 美国",
    "united states naval academy band": "国歌军乐 · 美国",

    # 11. 国歌军乐 · 俄罗斯 (National Anthems & Military Marches - Russia)
    "русский хор «волга»": "国歌军乐 · 俄罗斯",
    "хор и оркестр": "国歌军乐 · 俄罗斯",
    "arturo toscanini, nbc symphony orchestra": "国歌军乐 · 俄罗斯",
    "хор": "国歌军乐 · 俄罗斯",
    "военный оркестр": "国歌军乐 · 俄罗斯",

    # 12. 国歌军乐 · 法国 (National Anthems & Military Marches - France)
    "le choeur des enfants de montmartre": "国歌军乐 · 法国",
    "germaine sablon": "国歌军乐 · 法国",
    "georges thill, musique de la garde républicaine": "国歌军乐 · 法国",
    "musique de la garde républicaine": "国歌军乐 · 法国",
    "pierre d'assy": "国歌军乐 · 法国",
    "odeon orchestra (leopold stokowski)": "国歌军乐 · 法国",

    # 13. 国歌军乐 · 德国 (National Anthems & Military Marches - Germany)
    "michel nowak ensemble": "国歌军乐 · 德国",
    "berliner harmonie orchester": "国歌军乐 · 德国",
    "carl teike": "国歌军乐 · 德国",
    "trompeterkorps des kavallerie-regiments 6": "国歌军乐 · 德国",
    "josef franz wagner": "国歌军乐 · 德国",
    "herms niel (german march)": "国歌军乐 · 德国",
    "historische aufnahme": "国歌军乐 · 德国",
    "blasorchester": "国歌军乐 · 德国",
    "historische aufnahme 1901": "国歌军乐 · 德国",

    # 14. 国歌军乐 · 日本 (National Anthems & Military Marches - Japan)
    "日本典礼合唱团": "国歌军乐 · 日本",
    "濑户口藤吉": "国歌军乐 · 日本",
    "夏尔·勒鲁": "国歌军乐 · 日本",
    "imperial ensemble": "国歌军乐 · 日本",
    "陸軍戸山学校軍楽隊": "国歌军乐 · 日本",
    "columbia orchestra": "国歌军乐 · 日本",
    "帝国海軍軍楽隊": "国歌军乐 · 日本",
    "帝国海軍軍楽隊 (1909)": "国歌军乐 · 日本",

    # 15. 国歌军乐 · 英国 (National Anthems & Military Marches - UK)
    "band of the grenadier guards": "国歌军乐 · 英国",
    "royal philharmonic orchestra, city of london choir": "国歌军乐 · 英国",
    "military band": "国歌军乐 · 英国",
    "f. j. ricketts (kenneth j. alford)": "国歌军乐 · 英国",
    "dame clara butt": "国歌军乐 · 英国",
    "royal choral society": "国歌军乐 · 英国",
    "band of hm royal marines": "国歌军乐 · 英国",
    "pipes and drums of the royal scots dragoon guards": "国歌军乐 · 英国",
    "john mccormack": "国歌军乐 · 英国",

    # 16. 光影留声 · 银幕经典 (Film Scores & Soundtrack Classics)
    "ryuichi sakamoto": "光影留声 · 银幕经典",
    "joe hisaishi": "光影留声 · 银幕经典",
    "ennio morricone": "光影留声 · 银幕经典",
    "nino rota": "光影留声 · 银幕经典",
    "audrey hepburn, henry mancini": "光影留声 · 银幕经典",

    # 17. 霓虹夜航 · 都市律动 (City Pop & Synthwave)
    "mariya takeuchi": "霓虹夜航 · 都市律动",
    "miki matsubara": "霓虹夜航 · 都市律动",
    "tatsuro yamashita": "霓虹夜航 · 都市律动",
    "home": "霓虹夜航 · 都市律动",
    "m83": "霓虹夜航 · 都市律动",

    # 18. 拉丁微醺 · 波萨香颂 (Bossa Nova, Son Cubano & French Chanson)
    "stan getz, joão gilberto, astrud gilberto": "拉丁微醺 · 波萨香颂",
    "antônio carlos jobim, elis regina": "拉丁微醺 · 波萨香颂",
    "édith piaf": "拉丁微醺 · 波萨香颂",
    "buena vista social club": "拉丁微醺 · 波萨香颂",
    "françoise hardy": "拉丁微醺 · 波萨香颂",

    # 街巷叙事 · 民谣流行 (增补)
    "朴树": "街巷叙事 · 民谣流行",
    "赵雷": "街巷叙事 · 民谣流行",
}

MANUAL_GENRE = {
    # 国歌军乐 · 中国 (10)
    "中国人民解放军军乐团 - 义勇军进行曲 (中华人民共和国国歌).mp3": "国歌军乐 · 中国",
    "中央乐团合唱团 - 歌唱祖国.mp3": "国歌军乐 · 中国",
    "中央乐团合唱团 - 保卫黄河.mp3": "国歌军乐 · 中国",
    "中国人民解放军总政歌舞团 - 游击队歌.mp3": "国歌军乐 · 中国",
    "中央乐团合唱团 - 我们走在大路上.mp3": "国歌军乐 · 中国",
    "百代唱片 (Pathé Records) - 义勇军进行曲 (1935年原版唱片).mp3": "国歌军乐 · 中国",
    "中国人民解放军 - 东方红 (1963年录音).mp3": "国歌军乐 · 中国",
    "八路军战士合唱团 - 八路军进行曲 (1939年原始录音).mp3": "国歌军乐 · 中国",
    "中国人民解放军军乐团 - 义勇军进行曲 (1978-1982年版).mp3": "国歌军乐 · 中国",
    "粤语合唱团 - 义勇军进行曲 (粤语版).mp3": "国歌军乐 · 中国",

    # 国歌军乐 · 美国 (10)
    "United States Military Ensemble - The Star-Spangled Banner.mp3": "国歌军乐 · 美国",
    "John Philip Sousa - The Stars and Stripes Forever.mp3": "国歌军乐 · 美国",
    "The Sandpiper Chorus - Battle Hymn of the Republic.mp3": "国歌军乐 · 美国",
    "The Sandpiper Chorus - The Marines' Hymn (Halls of Montezuma).mp3": "国歌军乐 · 美国",
    "The Sandpiper Chorus - The Caissons Go Rolling Along.mp3": "国歌军乐 · 美国",
    "United States Marine Band - Semper Fidelis (永远忠诚).mp3": "国歌军乐 · 美国",
    "United States Marine Band - The Washington Post (华盛顿邮报进行曲).mp3": "国歌军乐 · 美国",
    "United States Marine Band - The Liberty Bell (自由钟进行曲).mp3": "国歌军乐 · 美国",
    "United States Marine Band - El Capitan (上尉进行曲).mp3": "国歌军乐 · 美国",
    "United States Naval Academy Band - Anchors Aweigh (起锚歌 - 海军军歌).mp3": "国歌军乐 · 美国",

    # 国歌军乐 · 俄罗斯 (10)
    "The Red Army Choir - State Anthem of the Soviet Union.mp3": "国歌军乐 · 俄罗斯",
    "The Red Army Choir - The Sacred War (Священная война).mp3": "国歌军乐 · 俄罗斯",
    "The Red Army Choir - Farewell of Slavianka.mp3": "国歌军乐 · 俄罗斯",
    "The Red Army Choir - Polyushko-polye.mp3": "国歌军乐 · 俄罗斯",
    "The Red Army Choir - Along the Vales and Hills.mp3": "国歌军乐 · 俄罗斯",
    "Русский хор «Волга» - Варшавянка (华沙工人歌).mp3": "国歌军乐 · 俄罗斯",
    "Хор и оркестр - Марш энтузиастов (热情者进行曲).mp3": "国歌军乐 · 俄罗斯",
    "Arturo Toscanini, NBC Symphony Orchestra - Интернационал (国际歌 - 1944).mp3": "国歌军乐 · 俄罗斯",
    "Хор - Рабочая Марсельеза (工人马赛曲).mp3": "国歌军乐 · 俄罗斯",
    "Военный оркестр - Старинный марш «Герой» (英雄古老进行曲).mp3": "国歌军乐 · 俄罗斯",

    # 国歌军乐 · 法国 (10)
    "Le Choeur des Enfants de Montmartre - La Marseillaise.mp3": "国歌军乐 · 法国",
    "Germaine Sablon - Le Chant des Partisans.mp3": "国歌军乐 · 法国",
    "Le Choeur des Enfants de Montmartre - Marche Lorraine.mp3": "国歌军乐 · 法国",
    "Le Choeur des Enfants de Montmartre - Le Regiment de Sambre et Meuse.mp3": "国歌军乐 · 法国",
    "Le Choeur des Enfants de Montmartre - Le Chant des Girondins.mp3": "国歌军乐 · 法国",
    "Georges Thill, Musique de la Garde Républicaine - La Marseillaise (马赛曲 - 蒂尔演唱版).mp3": "国歌军乐 · 法国",
    "Georges Thill, Musique de la Garde Républicaine - Le Chant du départ (出征之歌).mp3": "国歌军乐 · 法国",
    "Musique de la Garde Républicaine - La Marseillaise (马赛曲 - 共和国卫队军乐版).mp3": "国歌军乐 · 法国",
    "Pierre d'Assy - Le Régiment de Sambre-et-Meuse (1905年唱片).mp3": "国歌军乐 · 法国",
    "Odeon Orchestra (Leopold Stokowski) - Sambre et Meuse (桑布尔与默兹 - 管弦乐版).mp3": "国歌军乐 · 法国",

    # 国歌军乐 · 德国 (10)
    "Michel Nowak Ensemble - Das Lied der Deutschen (Deutschlandlied).mp3": "国歌军乐 · 德国",
    "Berliner Harmonie Orchester - Preussens Gloria.mp3": "国歌军乐 · 德国",
    "Carl Teike - Alte Kameraden.mp3": "国歌军乐 · 德国",
    "Trompeterkorps des Kavallerie-Regiments 6 - Der Hohenfriedberger Marsch.mp3": "国歌军乐 · 德国",
    "Josef Franz Wagner - Unter dem Doppeladler.mp3": "国歌军乐 · 德国",
    "Herms Niel (German March) - Erika (艾丽卡 - 德军行军歌).mp3": "国歌军乐 · 德国",
    "Historische Aufnahme - Die Wacht am Rhein (莱茵河卫兵).mp3": "国歌军乐 · 德国",
    "Blasorchester - Der Königgrätzer Marsch (柯尼希格雷茨进行曲).mp3": "国歌军乐 · 德国",
    "Historische Aufnahme 1901 - Heil dir im Siegerkranz (胜利者桂冠万岁).mp3": "国歌军乐 · 德国",
    "United States Marine Band - Yorckscher Marsch (约克进行曲).mp3": "国歌军乐 · 德国",

    # 国歌军乐 · 日本 (10)
    "日本典礼合唱团 - 君之代 (Kimigayo).mp3": "国歌军乐 · 日本",
    "濑户口藤吉 - 军舰进行曲 (Gunkan Koshinkyoku).mp3": "国歌军乐 · 日本",
    "濑户口藤吉 - 敷岛舰进行曲 (Shikishima March).mp3": "国歌军乐 · 日本",
    "夏尔·勒鲁 - 拔刀队进行曲 (Battotai).mp3": "国歌军乐 · 日本",
    "Imperial Ensemble - Japanese National March.mp3": "国歌军乐 · 日本",
    "陸軍戸山学校軍楽隊 - 分列行進曲 (阅兵分列进行曲).mp3": "国歌军乐 · 日本",
    "陸軍戸山学校軍楽隊 - 雪の進軍 (雪中行军).mp3": "国歌军乐 · 日本",
    "Columbia Orchestra - 露営の歌 (露营之歌).mp3": "国歌军乐 · 日本",
    "帝国海軍軍楽隊 - 海軍記念日を称ふる歌 (海军纪念日颂歌).mp3": "国歌军乐 · 日本",
    "帝国海軍軍楽隊 (1909) - 君が代 ／ 君が代行進曲 (1909年).mp3": "国歌军乐 · 日本",

    # 国歌军乐 · 英国 (10)
    "Band of the Grenadier Guards - God Save the King (天佑吾王 - 英国国歌).mp3": "国歌军乐 · 英国",
    "United States Army Strings - Rule, Britannia! (统治吧，不列颠尼亚).mp3": "国歌军乐 · 英国",
    "Military Band - The British Grenadiers (英国近卫掷弹兵进行曲).mp3": "国歌军乐 · 英国",
    "F. J. Ricketts (Kenneth J. Alford) - Colonel Bogey March (博吉上校进行曲).mp3": "国歌军乐 · 英国",
    "Dame Clara Butt - Land of Hope and Glory (希望与荣耀之地).mp3": "国歌军乐 · 英国",
    "Royal Choral Society - Jerusalem (耶路撒冷 - 英格兰颂歌).mp3": "国歌军乐 · 英国",
    "Royal Choral Society - I Vow to Thee, My Country (我向祖国起誓).mp3": "国歌军乐 · 英国",
    "Band of HM Royal Marines - Heart of Oak (橡木之心 - 皇家海军军歌).mp3": "国歌军乐 · 英国",
    "Pipes and Drums of the Royal Scots Dragoon Guards - Scotland the Brave (勇敢的苏格兰).mp3": "国歌军乐 · 英国",
    "John McCormack - It's a Long Way to Tipperary (遥远的蒂珀雷里 - 1914年唱片).mp3": "国歌军乐 · 英国",

    # 光影留声 · 银幕经典 (5)
    "Ryuichi Sakamoto - Merry Christmas Mr. Lawrence (圣诞快乐，劳伦斯先生).mp3": "光影留声 · 银幕经典",
    "Joe Hisaishi - One Summer's Day (那个夏天 · 千与千寻).mp3": "光影留声 · 银幕经典",
    "Ennio Morricone - Cinema Paradiso (天堂电影院).mp3": "光影留声 · 银幕经典",
    "Nino Rota - Speak Softly Love (教父主题曲).mp3": "光影留声 · 银幕经典",
    "Audrey Hepburn, Henry Mancini - Moon River (月亮河 · 蒂凡尼的早餐).mp3": "光影留声 · 银幕经典",

    # 霓虹夜航 · 都市律动 (5)
    "Mariya Takeuchi - Plastic Love (プラスティック・ラブ).mp3": "霓虹夜航 · 都市律动",
    "Miki Matsubara - Stay With Me (真夜中のドア).mp3": "霓虹夜航 · 都市律动",
    "Tatsuro Yamashita - Ride on Time.mp3": "霓虹夜航 · 都市律动",
    "HOME - Resonance.mp3": "霓虹夜航 · 都市律动",
    "M83 - Midnight City.mp3": "霓虹夜航 · 都市律动",

    # 拉丁微醺 · 波萨香颂 (5)
    "Stan Getz, João Gilberto, Astrud Gilberto - The Girl from Ipanema (伊帕内玛女孩).mp3": "拉丁微醺 · 波萨香颂",
    "Antônio Carlos Jobim, Elis Regina - Águas de Março (三月之水).mp3": "拉丁微醺 · 波萨香颂",
    "Édith Piaf - La Vie en rose (玫瑰人生).mp3": "拉丁微醺 · 波萨香颂",
    "Buena Vista Social Club - Chan Chan.mp3": "拉丁微醺 · 波萨香颂",
    "Françoise Hardy - Comment te dire adieu.mp3": "拉丁微醺 · 波萨香颂",

    # 街巷叙事 · 民谣流行 (增补)
    "朴树 - 平凡之路.mp3": "街巷叙事 · 民谣流行",
    "赵雷 - 成都.mp3": "街巷叙事 · 民谣流行",
    # 古典沙龙 · 剧场礼乐 (同名/共享歌手曲目显式锁定)
    "The Red Army Choir - Коробейники (SPOTISAVER).mp3": "古典沙龙 · 剧场礼乐",
    "The Red Army Choir - Katyusha (Катюша).mp3": "古典沙龙 · 剧场礼乐",
    "The Red Army Choir - Kalinka (Калинка).mp3": "古典沙龙 · 剧场礼乐",
    "National Anthem- United States - Star Spangled Banner.mp3": "古典沙龙 · 剧场礼乐",
    "United States of America National Anthem (Instrumental).mp3": "古典沙龙 · 剧场礼乐",
    "Tchaikovsky Swan Lake Suite, Op. 20a I. Scene Swan Theme. Moderato - Berliner Philharmoniker.mp3": "古典沙龙 · 剧场礼乐",

    # 暗夜怪谈 · 模拟恐怖
    "Mandela Catalogue_ Amazing Grace (Full Version).mp3": "暗夜怪谈 · 模拟恐怖",
    "The Caretaker - It's Just a Burning Memory.mp3": "暗夜怪谈 · 模拟恐怖",
    "The Caretaker - Libet's Delay.mp3": "暗夜怪谈 · 模拟恐怖",
    "Al Bowlly, Sid Phillips - Heartaches (1931).mp3": "暗夜怪谈 · 模拟恐怖",
    "Al Bowlly, Ray Noble - Midnight, the Stars and You (1934).mp3": "暗夜怪谈 · 模拟恐怖",
    "IBM 7094 (Max Mathews) - Daisy Bell (Bicycle Built for Two, 1961).mp3": "暗夜怪谈 · 模拟恐怖",
    "Kane Pixels - Cold Floor (The Backrooms OST).mp3": "暗夜怪谈 · 模拟恐怖",
    "Local 58 (Kris Straub) - Contingency (Analog Broadcast).mp3": "暗夜怪谈 · 模拟恐怖",
    "Instupendo - Six Forty Seven.mp3": "暗夜怪谈 · 模拟恐怖",
    "A Silver Mt. Zion - 13 Angels Standing Guard 'Round the Side of Your Bed.mp3": "暗夜怪谈 · 模拟恐怖",
    "Øneheart, reidenshi - snowfall.mp3": "暗夜怪谈 · 模拟恐怖",
    "Akira Yamaoka - Promise (Reprise).mp3": "暗夜怪谈 · 模拟恐怖",
    "Boards of Canada - Beware the Friendly Stranger.mp3": "暗夜怪谈 · 模拟恐怖",
    "Boards of Canada - Gyroscope.mp3": "暗夜怪谈 · 模拟恐怖",
    "The Caretaker - We Don't Have Many Days.mp3": "暗夜怪谈 · 模拟恐怖",
    "The Ink Spots - I Don't Want to Set the World on Fire.mp3": "暗夜怪谈 · 模拟恐怖",
    "Vera Lynn - We'll Meet Again.mp3": "暗夜怪谈 · 模拟恐怖",
    "Tiny Tim - Tiptoe Through the Tulips.mp3": "暗夜怪谈 · 模拟恐怖",
    "Patience & Prudence - Tonight You Belong to Me.mp3": "暗夜怪谈 · 模拟恐怖",
    "Grouper - Poison Tree.mp3": "暗夜怪谈 · 模拟恐怖",
    "Pastel Ghost - Dark Beach.mp3": "暗夜怪谈 · 模拟恐怖",
    "Lorn - Acid Rain.mp3": "暗夜怪谈 · 模拟恐怖",

    # 世界民谣 · 万国乡音
    "北京天使合唱团 - 茉莉花 (Jasmine Flower · 中国民谣).mp3": "世界民谣 · 万国乡音",
    "Eva Cassidy - Danny Boy (丹尼男孩 · 爱尔兰民谣).mp3": "世界民谣 · 万国乡音",
    "The Corries - Loch Lomond (罗梦湖畔 · 苏格兰民谣).mp3": "世界民谣 · 万国乡音",
    "Simon & Garfunkel - Scarborough Fair (斯卡布罗集市 · 英格兰民谣).mp3": "世界民谣 · 万国乡音",
    "Milva - Bella Ciao (啊朋友再见 · 意大利民谣).mp3": "世界民谣 · 万国乡音",
    "由紀さおり・安田祥子 - さくらさくら (Sakura Sakura · 日本民谣).mp3": "世界民谣 · 万国乡音",
    "Youn Sun Nah (罗玧宣) - Arirang (아리랑 · 韩国民谣).mp3": "世界民谣 · 万国乡音",
    "Yves Montand - Le Temps des cerises (樱桃时节 · 法国民谣).mp3": "世界民谣 · 万国乡音",
    "Hermann Prey - In einem kühlen Grunde (山谷清泉 · 德国民谣).mp3": "世界民谣 · 万国乡音",
    "Vicente Fernández - Cielito Lindo (美丽的甜心 · 墨西哥民谣).mp3": "世界民谣 · 万国乡音",
    "Compay Segundo - Guajira Guantanamera (关塔那摩姑娘 · 古巴民谣).mp3": "世界民谣 · 万国乡音",
    "The Animals - The House of the Rising Sun (日升之屋 · 美国民谣).mp3": "世界民谣 · 万国乡音",

    # 流金热浪 · 时代新声
    "Lady Gaga, Bruno Mars - Die With A Smile.mp3": "流金热浪 · 时代新声",
    "ROSÉ, Bruno Mars - APT.mp3": "流金热浪 · 时代新声",
    "Billie Eilish - BIRDS OF A FEATHER.mp3": "流金热浪 · 时代新声",
    "Kendrick Lamar, SZA - Luther.mp3": "流金热浪 · 时代新声",
    "Alex Warren - Ordinary.mp3": "流金热浪 · 时代新声",
    "LBI利比 - 跳楼机.mp3": "流金热浪 · 时代新声",
    "吉星出租 - 暮色回响.mp3": "流金热浪 · 时代新声",
    "承桓 - 我会等.mp3": "流金热浪 · 时代新声",
    "温奕心 - 一路生花.mp3": "流金热浪 · 时代新声",
    "张碧晨, 杨坤 - 在加纳共和国离婚 (Live).mp3": "流金热浪 · 时代新声",
}


def infer_genre_from_tag(raw_genre):
    if not raw_genre:
        return ""
    g = raw_genre.lower()
    # Check indie / post-rock / post-punk / shoegaze FIRST with word boundaries before ost or general rock
    if re.search(r"\b(indie|post-rock|post-punk|shoegaze|alternative|dream pop|synth)\b", g):
        return "先锋浪潮 · 独立摇滚"
    if re.search(r"\b(soundtrack|film score|ost|cinema|score)\b", g):
        return "光影留声 · 银幕经典"
    if re.search(r"\b(city pop|synthwave|vaporwave|retrowave)\b", g):
        return "霓虹夜航 · 都市律动"
    if re.search(r"\b(bossa|chanson|samba|afro-cuban|son cubano)\b", g):
        return "拉丁微醺 · 波萨香颂"
    if re.search(r"\b(vocal jazz|crooner|torch)\b", g):
        return "黄金年代 · 爵士名伶"
    if re.search(r"\b(jazz|swing|bop|ragtime|bebop)\b", g):
        return "蓝调之音 · 器乐爵士"
    if re.search(r"\b(soul|r&b|rnb|blues|funk|motown)\b", g):
        return "灵魂低吟 · 节奏蓝调"
    if re.search(r"\b(rock|metal|punk|grunge)\b", g):
        return "赤焰岁月 · 华语摇滚"
    if re.search(r"\b(classical|tango|orchestra|piano|march|hymn|anthem)\b", g):
        return "古典沙龙 · 剧场礼乐"
    if re.search(r"\b(folk|pop|ballad|acoustic|singer)\b", g):
        return "街巷叙事 · 民谣流行"
    return raw_genre


def read_tags_and_info(path):
    """Read artist/album/title/genre tags, duration, and embedded lyrics."""
    try:
        import mutagen
        raw = mutagen.File(path)
        info = getattr(raw, "info", None) if raw is not None else None
        dur = round(info.length, 1) if info is not None and getattr(info, "length", None) else 0
        embedded_lrc = ""
        raw_tags = getattr(raw, "tags", None) if raw is not None else None
        if raw_tags:
            for k in raw_tags.keys():
                if k.startswith(("USLT", "©lyr", "LYRICS")):
                    val = raw_tags[k]
                    raw_text = getattr(val, "text", val)
                    if isinstance(raw_text, (list, tuple)):
                        raw_text = "\n".join(str(x) for x in raw_text if x is not None)
                    embedded_lrc = str(raw_text).strip()
                    if embedded_lrc:
                        break
        t = mutagen.File(path, easy=True)
        if t is None or not getattr(t, "tags", None):
            return "", "", "", "", dur, embedded_lrc

        def first(key):
            v = t.tags.get(key) or [""]
            return str(v[0]).strip()

        return first("artist"), first("album"), first("title"), first("genre"), dur, embedded_lrc
    except Exception:
        return "", "", "", "", 0, ""


SYMPHONY_TRACK_ORDER = {
    "fragile - live at the symphony": 1,
    "valentine - live at the symphony": 2,
    "dear soulmate - live at the symphony": 3,
    "i wish you love - live at the symphony": 4,
    "night light - live at the symphony": 5,
    "ég veit þú kemur - live at the symphony": 6,
    "falling behind - live at the symphony": 7,
    "best friend - live at the symphony": 8,
    "like the movies - live at the symphony": 9,
    "the nearness of you - live at the symphony": 10,
    "let you break my heart again - live at the symphony": 11,
    "what love will do to you - live at the symphony": 12,
    "beautiful stranger - live at the symphony": 13,
    "everytime we say goodbye - live at the symphony": 14,
}


def read_track_extra_tags(path):
    """Read optional integer trackNo and 4-digit year from ID3 tags."""
    try:
        import mutagen
        t = mutagen.File(path, easy=True)
        if t is None or not getattr(t, "tags", None):
            return 0, ""
        raw_trk = str((t.tags.get("tracknumber") or [""])[0]).strip()
        trk_no = 0
        if raw_trk:
            m_trk = re.match(r"^(\d+)", raw_trk)
            if m_trk:
                trk_no = int(m_trk.group(1))
        raw_date = str((t.tags.get("date") or t.tags.get("year") or [""])[0]).strip()
        year = ""
        m_yr = re.search(r"\b(19\d{2}|20\d{2})\b", raw_date)
        if m_yr:
            year = m_yr.group(1)
        return trk_no, year
    except Exception:
        return 0, ""


def parse_stem_artist_title(fname, artist="", title=""):
    """Fallback artist/title extraction from filename when ID3 tags are absent."""
    stem = os.path.splitext(fname)[0]
    for suffix in ("_spotdown.org", " spotdown.org", " (SPOTISAVER)"):
        if stem.lower().endswith(suffix.lower()):
            stem = stem[: -len(suffix)].strip()

    if not artist:
        artist = MANUAL_ARTIST.get(fname, "")

    if not title:
        raw_stem = stem.replace("_-_", " - ")
        if " - " in raw_stem:
            left, right = raw_stem.split(" - ", 1)
            left, right = left.strip(), right.strip()
            if not artist:
                artist = left.replace("_", " ").strip()
                title = right
            elif artist.lower() == left.lower():
                title = right
            elif artist.lower() == right.lower() or right.lower() in artist.lower():
                title = left
            else:
                title = raw_stem
        else:
            title = raw_stem.replace("-", " ")
        title = " ".join(title.replace("_", " ").split())

    for suffix in (" spotdown.org", " (SPOTISAVER)"):
        if title.endswith(suffix):
            title = title[: -len(suffix)].strip()
    return artist, title


INSTRUMENTAL_HINT_RE = re.compile(
    r"\b(instrumental|symphony|concerto|sonata|nocturne|prelude|overture|suite,\s*op\.|gymnop[eé]die|clair de lune|four seasons|philharmoniker|philharmonic)\b|纯音乐|器乐",
    re.I,
)
VOCAL_HINT_RE = re.compile(r"\b(choir|chorus|vocal|tenor|soprano|baritone)\b|合唱|演唱", re.I)
LRC_TS_SECONDS_RE = re.compile(r"\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?\]")


def is_likely_instrumental(artist, title, album="", raw_genre=""):
    blob = " ".join([artist or "", title or "", album or "", raw_genre or ""])
    if VOCAL_HINT_RE.search(blob) and "instrumental" not in blob.lower():
        return False
    return bool(INSTRUMENTAL_HINT_RE.search(blob))


def max_lrc_timestamp_sec(lrc_text):
    max_sec = 0.0
    for m in LRC_TS_SECONDS_RE.finditer(lrc_text or ""):
        mins = int(m.group(1))
        secs = int(m.group(2))
        frac_str = m.group(3) or "0"
        frac = int(frac_str) / (10 ** len(frac_str))
        t = mins * 60 + secs + frac
        if t > max_sec:
            max_sec = t
    return max_sec


META_TAG_RE = re.compile(r"^\[(id|ar|ti|al|by|hash|sign|qq|total|re|ve):.*\]$", re.I)
TIME_TAG_RE = re.compile(r"\[\d{1,3}:\d{2}(?:[.:]\d{1,3})?\]")


def clean_lrc_text(text):
    if not text:
        return ""
    text = text.lstrip("\ufeff").replace("\r\n", "\n").replace("\r", "\n")
    out = []
    for ln in text.split("\n"):
        s = ln.strip()
        if not s or META_TAG_RE.match(s) or s == "[offset:0]":
            continue
        out.append(s)
    return "\n".join(out)


def fetch_online_lyrics(artist, title, album, target_dur):
    """Best-effort online LRC lookup for newly uploaded tracks."""
    if is_likely_instrumental(artist, title, album):
        return {"type": "instrumental"}

    # 1. NetEase Cloud Music
    try:
        q = ("%s %s" % (artist, title)).strip()
        data = urllib.parse.urlencode({"s": q, "type": 1, "offset": 0, "limit": 5}).encode("utf-8")
        req = urllib.request.Request(
            "https://music.163.com/api/search/get",
            data=data,
            headers={"User-Agent": "Mozilla/5.0", "Referer": "https://music.163.com", "Cookie": "NMTID=1; os=pc"},
        )
        with urllib.request.urlopen(req, timeout=8) as r:
            songs = (json.loads(r.read().decode("utf-8")).get("result") or {}).get("songs") or []
        for s in songs[:3]:
            sdur = (s.get("duration") or 0) / 1000.0
            if target_dur > 0 and abs(sdur - target_dur) > 12:
                continue
            sid = s["id"]
            lurl = "https://music.163.com/api/song/lyric?os=pc&id=%s&lv=-1&kv=-1&tv=-1" % sid
            lreq = urllib.request.Request(lurl, headers={"User-Agent": "Mozilla/5.0", "Referer": "https://music.163.com"})
            with urllib.request.urlopen(lreq, timeout=8) as lr:
                lres = json.loads(lr.read().decode("utf-8"))
            if lres.get("nolyric"):
                return {"type": "instrumental"}
            lrc = clean_lrc_text((lres.get("lrc") or {}).get("lyric") or "")
            tlrc = clean_lrc_text((lres.get("tlyric") or {}).get("lyric") or "")
            if "纯音乐，请欣赏" in lrc or "此歌曲为没有填词的纯音乐" in lrc:
                return {"type": "instrumental"}
            if len(TIME_TAG_RE.findall(lrc)) >= 3:
                entry = {"type": "synced", "lrc": lrc}
                if len(TIME_TAG_RE.findall(tlrc)) >= 3:
                    entry["tlyric"] = tlrc
                return entry
    except Exception:
        pass

    # 2. Kugou LRC
    try:
        kw = ("%s %s" % (artist, title)).strip()
        u = "https://mobilecdn.kugou.com/api/v3/search/song?format=json&keyword=" + urllib.parse.quote(kw) + "&page=1&pagesize=4"
        with urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "Mozilla/5.0"}), timeout=8) as r:
            info = (json.loads(r.read().decode("utf-8")).get("data") or {}).get("info") or []
        for item in info[:2]:
            sdur = item.get("duration") or 0
            if target_dur > 0 and abs(sdur - target_dur) > 15:
                continue
            ku2 = "https://krcs.kugou.com/search?ver=1&man=yes&client=mobi&keyword=%s&duration=%d&hash=%s&album_audio_id=" % (
                urllib.parse.quote(item.get("filename", "")),
                int(sdur * 1000),
                item.get("hash", ""),
            )
            with urllib.request.urlopen(urllib.request.Request(ku2, headers={"User-Agent": "Mozilla/5.0"}), timeout=8) as r2:
                cands = json.loads(r2.read().decode("utf-8")).get("candidates") or []
            if cands:
                ku3 = "https://lyrics.kugou.com/download?ver=1&client=pc&id=%s&accesskey=%s&fmt=lrc&charset=utf8" % (
                    cands[0]["id"],
                    cands[0]["accesskey"],
                )
                with urllib.request.urlopen(urllib.request.Request(ku3, headers={"User-Agent": "Mozilla/5.0"}), timeout=8) as r3:
                    dl = json.loads(r3.read().decode("utf-8"))
                lrc = clean_lrc_text(base64.b64decode(dl.get("content", "")).decode("utf-8", errors="replace"))
                if "纯音乐，请欣赏" in lrc:
                    return {"type": "instrumental"}
                if len(TIME_TAG_RE.findall(lrc)) >= 3:
                    return {"type": "synced", "lrc": lrc}
    except Exception:
        pass

    # 3. LRCLIB (Synced LRC database for international/Russian/English tracks)
    try:
        q = ("%s %s" % (artist, title)).strip()
        u = "https://lrclib.net/api/search?q=" + urllib.parse.quote(q)
        with urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "MusicBox/1.0"}), timeout=8) as r:
            items = json.loads(r.read().decode("utf-8", errors="replace")) or []
        for item in items[:4]:
            if item.get("instrumental"):
                return {"type": "instrumental"}
            sdur = float(item.get("duration") or 0)
            if target_dur > 0 and sdur > 0 and abs(sdur - target_dur) > 15:
                continue
            lrc = clean_lrc_text(item.get("syncedLyrics") or "")
            if len(TIME_TAG_RE.findall(lrc)) >= 3:
                return {"type": "synced", "lrc": lrc}
    except Exception:
        pass

    # 4. api.lrc.cx fallback (skip blind durationless fallback for pure instrumental works)
    if is_likely_instrumental(artist, title, album):
        return {"type": "instrumental"}

    try:
        params = {"title": title, "artist": artist}
        if album and album != "Unknown Album":
            params["album"] = album
        u = "https://api.lrc.cx/lyrics?" + urllib.parse.urlencode(params)
        with urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "MusicBox/1.0"}), timeout=8) as r:
            lrc = clean_lrc_text(r.read().decode("utf-8", errors="replace"))
        if len(TIME_TAG_RE.findall(lrc)) >= 3:
            max_ts = max_lrc_timestamp_sec(lrc)
            if target_dur <= 0 or max_ts <= target_dur + 20:
                return {"type": "synced", "lrc": lrc}
    except Exception:
        pass
    return None


def resolve_genre(fname, artist, raw_genre):
    if fname in MANUAL_GENRE:
        return MANUAL_GENRE[fname]
    if raw_genre and raw_genre.startswith("国歌军乐"):
        return raw_genre
    if artist:
        mapped = ARTIST_GENRE.get(artist.strip().lower())
        if mapped:
            return mapped
    inferred = infer_genre_from_tag(raw_genre)
    return inferred or "其他典藏"


def main():
    if not os.path.isdir(MUSIC_DIR):
        print("music/ dir not found, nothing to do")
        return

    existing_lyrics = {}
    if os.path.isfile(LYRICS_OUT):
        try:
            with open(LYRICS_OUT, "r", encoding="utf-8") as lf:
                existing_lyrics = json.load(lf) or {}
        except Exception:
            existing_lyrics = {}

    tracks = []
    covers = {}
    new_lyrics = {}

    for root, dirs, files in os.walk(MUSIC_DIR):
        dirs.sort()
        for fname in sorted(files):
            ext = os.path.splitext(fname)[1].lower()
            rel = os.path.join(root, fname).replace("\\", "/")
            d = os.path.dirname(rel)
            if ext in AUDIO_EXTS:
                full_path = os.path.join(root, fname)
                artist, album, title, raw_genre, dur, embedded_lrc = read_tags_and_info(full_path)
                artist, title = parse_stem_artist_title(fname, artist, title)
                trk_no, year = read_track_extra_tags(full_path)
                if not trk_no and album.lower() == "a night at the symphony":
                    trk_no = SYMPHONY_TRACK_ORDER.get(title.lower(), 0)
                    if not year:
                        year = "2023"
                genre = resolve_genre(fname, artist, raw_genre)
                entry = {
                    "title": title,
                    "artist": artist,
                    "album": album,
                    "genre": genre,
                    "url": rel,
                    "dir": d,
                }
                if trk_no > 0:
                    entry["trackNo"] = trk_no
                if year:
                    entry["year"] = year
                tracks.append(entry)

                # Sidecar .lrc next to audio overrides or populates lyrics
                sidecar = os.path.splitext(full_path)[0] + ".lrc"
                if os.path.isfile(sidecar):
                    with open(sidecar, "r", encoding="utf-8", errors="replace") as sf:
                        new_lyrics[rel] = {"type": "synced", "lrc": clean_lrc_text(sf.read())}
                elif rel in existing_lyrics:
                    new_lyrics[rel] = existing_lyrics[rel]
                elif embedded_lrc:
                    new_lyrics[rel] = {"type": "synced", "lrc": clean_lrc_text(embedded_lrc)}
                else:
                    fetched = fetch_online_lyrics(artist, title, album, dur)
                    if fetched:
                        new_lyrics[rel] = fetched
            elif ext in IMG_EXTS:
                base = os.path.splitext(fname)[0].lower()
                if base in COVER_NAMES or d not in covers:
                    covers[d] = rel

    for t in tracks:
        d = t["dir"]
        while True:
            if d in covers:
                t["cover"] = covers[d]
                break
            if not d:
                break
            d = os.path.dirname(d)

    tracks.sort(
        key=lambda t: (t["artist"].lower(), t["artist"], t["title"].lower())
    )

    with open(OUT, "w", encoding="utf-8", newline="\n") as fh:
        json.dump(tracks, fh, ensure_ascii=False, indent=2)

    ordered_lyrics = {t["url"]: new_lyrics[t["url"]] for t in tracks if t["url"] in new_lyrics}
    with open(LYRICS_OUT, "w", encoding="utf-8", newline="\n") as lf:
        json.dump(ordered_lyrics, lf, ensure_ascii=False, separators=(",", ":"))

    artists = len({t["artist"] for t in tracks if t["artist"]})
    genres = len({t["genre"] for t in tracks if t["genre"]})
    print(
        "generated %s (%d tracks, %d artists, %d genres) and %s (%d entries)"
        % (OUT, len(tracks), artists, genres, LYRICS_OUT, len(ordered_lyrics))
    )


if __name__ == "__main__":
    sys.exit(main())
