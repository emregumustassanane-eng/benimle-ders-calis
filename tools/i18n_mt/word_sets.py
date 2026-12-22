"""Adam Asmaca / Kelime Avı / Harf Karıştırma için elle seçilmiş, kategorili kelimeler."""
RAW = '''
de|TIERE|giraffe pinguin delfin kaninchen elefant ente tiger hase|ESSEN|erdbeere kirsche banane suppe käse nudeln salat apfel|SCHULE|bleistift lehrer lineal heft papier tafel buch prüfung|NATUR|wald wüste fluss wolke vulkan regen blume sonne|ZUHAUSE|küche fenster kissen teppich spiegel treppe lampe sofa
fr|ANIMAUX|girafe pingouin dauphin lapin éléphant canard tigre renard|ALIMENTS|fraise cerise banane soupe fromage gâteau salade pomme|ÉCOLE|crayon cahier règle gomme papier tableau livre examen|NATURE|forêt désert rivière nuage volcan pluie fleur soleil|MAISON|cuisine fenêtre oreiller tapis miroir escalier lampe canapé
es|ANIMALES|jirafa pingüino delfín conejo elefante pato tigre zorro|COMIDA|fresa cereza plátano sopa queso galleta ensalada manzana|ESCUELA|lápiz cuaderno regla goma papel pizarra libro examen|NATURALEZA|bosque desierto río nube volcán lluvia flor montaña|CASA|cocina ventana almohada alfombra espejo escalera lámpara sofá
it|ANIMALI|giraffa pinguino delfino coniglio elefante anatra tigre volpe|CIBO|fragola ciliegia banana zuppa formaggio biscotto insalata mela|SCUOLA|matita quaderno righello gomma carta lavagna libro esame|NATURA|foresta deserto fiume nuvola vulcano pioggia fiore montagna|CASA|cucina finestra cuscino tappeto specchio scala lampada divano
pt|ANIMAIS|girafa pinguim golfinho coelho elefante pato tigre raposa|COMIDA|morango cereja banana sopa queijo bolacha salada laranja|ESCOLA|lápis caderno régua borracha papel quadro livro exame|NATUREZA|floresta deserto rio nuvem vulcão chuva flor montanha|CASA|cozinha janela almofada tapete espelho escada lâmpada sofá
nl|DIEREN|giraffe pinguïn dolfijn konijn olifant eend tijger egel|ETEN|aardbei kers banaan soep kaas koekje salade appel|SCHOOL|potlood schrift liniaal gum papier bord boek examen|NATUUR|bos woestijn rivier wolk vulkaan regen bloem berg|THUIS|keuken venster kussen tapijt spiegel trap lamp bank
pl|ZWIERZĘTA|żyrafa pingwin delfin królik słoń kaczka tygrys jeż|JEDZENIE|truskawka wiśnia banan zupa ser ciastko sałatka jabłko|SZKOŁA|ołówek zeszyt linijka gumka papier tablica książka egzamin|PRZYRODA|las pustynia rzeka chmura wulkan deszcz kwiat góra|DOM|kuchnia okno poduszka dywan lustro schody lampa kanapa
cs|ZVÍŘATA|žirafa tučňák delfín králík slon kachna tygr ježek|JÍDLO|jahoda třešeň banán polévka sýr sušenka salát jablko|ŠKOLA|tužka sešit pravítko guma papír tabule kniha zkouška|PŘÍRODA|les poušť řeka oblak sopka déšť květina hora|DOMOV|kuchyně okno polštář koberec zrcadlo schody lampa pohovka
ru|ЖИВОТНЫЕ|жираф пингвин дельфин кролик слон утка тигр лиса|ЕДА|клубника вишня банан суп сыр печенье салат яблоко|ШКОЛА|карандаш тетрадь линейка ластик бумага доска книга экзамен|ПРИРОДА|лес пустыня река облако вулкан дождь цветок гора|ДОМ|кухня окно подушка ковер зеркало лестница лампа диван
uk|ТВАРИНИ|жираф пінгвін дельфін кролик слон качка тигр лисиця|ЇЖА|полуниця вишня банан суп сир печиво салат яблуко|ШКОЛА|олівець зошит лінійка гумка папір дошка книга іспит|ПРИРОДА|ліс пустеля річка хмара вулкан дощ квітка гора|ДІМ|кухня вікно подушка килим дзеркало сходи лампа диван
ar|حيوانات|زرافة بطريق دلفين ارنب فيل بطة نمر ثعلب|طعام|فراولة كرز موز حساء جبن خبز سلطة تفاح|مدرسة|قلم دفتر مسطرة ممحاة ورقة سبورة كتاب امتحان|طبيعة|غابة صحراء نهر سحابة بركان مطر زهرة جبل|منزل|مطبخ نافذة وسادة سجادة مرآة سلم مصباح اريكة
fa|حیوانات|زرافه پنگوئن دلفین خرگوش فیل اردک ببر روباه|غذا|گیلاس موز سوپ پنیر نان سالاد سیب پلو|مدرسه|مداد دفتر خطکش کاغذ تخته کتاب امتحان معلم|طبیعت|جنگل بیابان رودخانه ابر باران گل کوه خورشید|خانه|آشپزخانه پنجره بالش فرش آینه پله چراغ مبل
ja|どうぶつ|きりん ぺんぎん いるか うさぎ きつね あひる とら ぱんだ|たべもの|いちご さくらんぼ ばなな すいか りんご おにぎり さらだ たまご|がっこう|えんぴつ じょうぎ けしごむ こくばん つくえ しけん せんせい きょうしつ|しぜん|もり さばく かわ くも かざん あめ はな やま|いえ|だいどころ まど まくら かがみ かいだん でんき とけい いす
'''
SETS = {}
for line in RAW.strip().splitlines():
    p = line.split('|')
    SETS[p[0]] = [(p[i], p[i + 1].split()) for i in range(1, len(p), 2)]
    assert all(len(w) == 8 for _, w in SETS[p[0]]), p[0]
