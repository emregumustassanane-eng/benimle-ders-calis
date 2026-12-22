"""Oyuna özgü terimler ve ana ekran metinleri için elle yazılmış karşılıklar.
TERMS: 7B modeline terim ipucu olarak verilir (pipeline.py gloss).
FIXED: İngilizce metin -> dillere göre kesin çeviri (pipeline.py emit)."""
L = 'de fr es it pt nl pl cs ru uk zh ja ar fa'.split()

def rows(txt):
    out = {}
    for line in txt.strip().splitlines():
        p = [x.strip() for x in line.split('|')]
        assert len(p) == 15, (len(p), line)
        out[p[0]] = dict(zip(L, p[1:]))
    return out

TERMS = rows('''
chest|Truhe|coffre|cofre|forziere|baú|schatkist|skrzynia|truhla|сундук|скриня|宝箱|宝箱|صندوق|صندوقچه
gems|Edelsteine|gemmes|gemas|gemme|gemas|edelstenen|klejnoty|drahokamy|самоцветы|самоцвіти|宝石|ジェム|جواهر|الماس
ticket|Ticket|ticket|ticket|biglietto|bilhete|ticket|bilet|vstupenka|билет|квиток|游戏券|チケット|تذكرة|بلیت
streak|Serie|série|racha|serie|sequência|reeks|seria|série|серия дней|серія днів|连续天数|連続記録|سلسلة الأيام|زنجیره روزها
break|Pause|pause|descanso|pausa|pausa|pauze|przerwa|přestávka|перерыв|перерва|休息|休憩|استراحة|استراحت
round|Runde|manche|ronda|round|ronda|ronde|runda|kolo|раунд|раунд|局|ラウンド|جولة|دور
''')

FIXED = rows('''
Study|Lernen|Étudier|Estudiar|Studia|Estudar|Studeren|Nauka|Učení|Учёба|Навчання|学习|勉強|الدراسة|مطالعه
Game Hall|Spielhalle|Salle de jeux|Sala de juegos|Sala giochi|Sala de jogos|Speelhal|Salon gier|Herna|Игровой зал|Ігрова зала|游戏厅|ゲームホール|صالة الألعاب|سالن بازی
🎮 Game Hall|🎮 Spielhalle|🎮 Salle de jeux|🎮 Sala de juegos|🎮 Sala giochi|🎮 Sala de jogos|🎮 Speelhal|🎮 Salon gier|🎮 Herna|🎮 Игровой зал|🎮 Ігрова зала|🎮 游戏厅|🎮 ゲームホール|🎮 صالة الألعاب|🎮 سالن بازی
Break Game Hall|Pausen-Spielhalle|Salle de jeux de pause|Sala de juegos del descanso|Sala giochi della pausa|Sala de jogos da pausa|Speelhal voor de pauze|Salon gier na przerwę|Herna na přestávku|Игровой зал для перерыва|Ігрова зала для перерви|休息游戏厅|休憩ゲームホール|صالة ألعاب الاستراحة|سالن بازی استراحت
Break games and chests|Pausenspiele und Truhen|Jeux de pause et coffres|Juegos para el descanso y cofres|Giochi per la pausa e forzieri|Jogos para a pausa e baús|Pauzespellen en schatkisten|Gry na przerwę i skrzynie|Hry na přestávku a truhly|Игры для перерыва и сундуки|Ігри для перерви та скрині|休息小游戏和宝箱|休憩ゲームと宝箱|ألعاب الاستراحة والصناديق|بازی‌های استراحت و صندوقچه‌ها
Buddy|Begleiter|Compagnon|Compañero|Compagno|Companheiro|Maatje|Towarzysz|Parťák|Напарник|Напарник|伙伴|相棒|الرفيق|همراه
Home|Start|Accueil|Inicio|Home|Início|Start|Start|Domů|Главная|Головна|首页|ホーム|الرئيسية|خانه
STUDY WITH ME|LERN MIT MIR|ÉTUDIE AVEC MOI|ESTUDIA CONMIGO|STUDIA CON ME|ESTUDA COMIGO|STUDEER MET MIJ|UCZ SIĘ ZE MNĄ|UČ SE SE MNOU|УЧИСЬ СО МНОЙ|НАВЧАЙСЯ ЗІ МНОЮ|和我一起学习|一緒に勉強しよう|ادرس معي|با من درس بخوان
Study With Me|Lern mit mir|Étudie avec moi|Estudia conmigo|Studia con me|Estuda comigo|Studeer met mij|Ucz się ze mną|Uč se se mnou|Учись со мной|Навчайся зі мною|和我一起学习|一緒に勉強しよう|ادرس معي|با من درس بخوان
How shall we study today?|Wie wollen wir heute lernen?|Comment étudie-t-on aujourd’hui ?|¿Cómo estudiamos hoy?|Come studiamo oggi?|Como vamos estudar hoje?|Hoe gaan we vandaag studeren?|Jak się dziś uczymy?|Jak se dnes budeme učit?|Как будем учиться сегодня?|Як будемо вчитися сьогодні?|今天怎么学习？|今日はどう勉強する？|كيف ندرس اليوم؟|امروز چطور درس بخوانیم؟
Start Studying Now|Jetzt lernen|Étudier maintenant|Empezar a estudiar|Inizia a studiare|Começar a estudar|Nu studeren|Zacznij naukę|Začít se učit|Начать учиться|Почати навчання|立即开始学习|今すぐ勉強開始|ابدأ الدراسة الآن|شروع مطالعه
One-Tap Start|Start mit einem Tippen|Démarrer en un geste|Inicio con un toque|Avvio con un tocco|Começar com um toque|Start met één tik|Start jednym dotknięciem|Start jedním klepnutím|Старт в одно касание|Старт одним дотиком|一键开始|ワンタップで開始|ابدأ بلمسة واحدة|شروع با یک لمس
Ready|Bereit|Prêt|Listo|Pronto|Pronto|Klaar|Gotowe|Připraveno|Готово|Готово|就绪|準備完了|جاهز|آماده
Weekly leaderboard|Wochenrangliste|Classement hebdomadaire|Clasificación semanal|Classifica settimanale|Classificação semanal|Weekklassement|Ranking tygodniowy|Týdenní žebříček|Рейтинг недели|Рейтинг тижня|每周排行榜|週間ランキング|لوحة الصدارة الأسبوعية|جدول برترین‌های هفته
Remember my choice, don't show this menu every time|Auswahl merken und dieses Menü nicht jedes Mal zeigen|Retenir mon choix, ne pas afficher ce menu à chaque fois|Recordar mi elección y no mostrar este menú cada vez|Ricorda la mia scelta, non mostrare questo menu ogni volta|Lembrar a minha escolha e não mostrar este menu sempre|Onthoud mijn keuze, toon dit menu niet elke keer|Zapamiętaj mój wybór, nie pokazuj tego menu za każdym razem|Zapamatovat volbu a nezobrazovat tuto nabídku pokaždé|Запомнить выбор и не показывать это меню каждый раз|Запам’ятати вибір і не показувати це меню щоразу|记住我的选择，不再每次显示此菜单|選択を記憶して、毎回このメニューを表示しない|تذكّر اختياري ولا تعرض هذه القائمة كل مرة|انتخابم را به خاطر بسپار و این منو را هر بار نشان نده
Skip tour|Tour überspringen|Passer la visite|Saltar el recorrido|Salta il tour|Saltar a visita|Rondleiding overslaan|Pomiń przewodnik|Přeskočit prohlídku|Пропустить обучение|Пропустити огляд|跳过引导|ツアーをスキップ|تخطي الجولة|رد کردن راهنما
Settings|Einstellungen|Paramètres|Ajustes|Impostazioni|Definições|Instellingen|Ustawienia|Nastavení|Настройки|Налаштування|设置|設定|الإعدادات|تنظیمات
Shop|Shop|Boutique|Tienda|Negozio|Loja|Winkel|Sklep|Obchod|Магазин|Магазин|商店|ショップ|المتجر|فروشگاه
Relax|Entspannung|Détente|Relajación|Relax|Relaxar|Ontspanning|Relaks|Relax|Релакс|Релакс|放松|リラックス|استرخاء|آرامش
Reflex|Reflexe|Réflexes|Reflejos|Riflessi|Reflexos|Reflexen|Refleks|Reflexy|Реакция|Реакція|反应|反射神経|ردة الفعل|واکنش
Reflex Test|Reaktionstest|Test de réflexes|Prueba de reflejos|Test dei riflessi|Teste de reflexos|Reflextest|Test refleksu|Test reflexů|Тест на реакцию|Тест на реакцію|反应测试|反射神経テスト|اختبار ردة الفعل|آزمون واکنش
Chess|Schach|Échecs|Ajedrez|Scacchi|Xadrez|Schaken|Szachy|Šachy|Шахматы|Шахи|国际象棋|チェス|الشطرنج|شطرنج
Checkers|Dame|Dames|Damas|Dama|Damas|Dammen|Warcaby|Dáma|Шашки|Шашки|跳棋|チェッカー|الداما|چکرز
Hangman|Galgenmännchen|Le pendu|Ahorcado|L’impiccato|Forca|Galgje|Wisielec|Šibenice|Виселица|Шибениця|猜单词|ハングマン|الرجل المشنوق|حدس کلمه
Minesweeper|Minesweeper|Démineur|Buscaminas|Campo minato|Campo Minado|Mijnenveger|Saper|Hledání min|Сапёр|Сапер|扫雷|マインスイーパー|كاسحة الألغام|مین‌روب
Paw Memory|Pfoten-Memory|Memory des pattes|Memoria de patitas|Memory delle zampe|Memória das patinhas|Pootjes-memory|Memory z łapkami|Tlapkové pexeso|Память: лапки|Пам’ять: лапки|爪印记忆|肉球メモリー|ذاكرة المخالب|حافظه پنجه‌ها
Pixel Snake|Pixel-Schlange|Serpent pixel|Serpiente de píxeles|Serpente pixel|Cobra pixel|Pixelslang|Pikselowy wąż|Pixelový had|Пиксельная змейка|Піксельна змійка|像素贪吃蛇|ピクセルスネーク|ثعبان البكسل|مار پیکسلی
Brick Breaker|Ziegelbrecher|Casse-briques|Rompeladrillos|Spaccamattoni|Quebra-tijolos|Stenenbreker|Rozbijanie cegieł|Rozbíječ cihel|Разбей кирпичи|Розбий цеглу|打砖块|ブロック崩し|محطم الطوب|آجرشکن
Word Scramble|Buchstabensalat|Lettres mélangées|Letras revueltas|Lettere mescolate|Letras baralhadas|Letters husselen|Rozsypane litery|Přeházená písmena|Перемешанные буквы|Перемішані літери|字母重组|文字ならべかえ|الأحرف المبعثرة|حروف درهم
Lights Out|Lichter aus|Éteins tout|Apaga las luces|Spegni le luci|Apaga as luzes|Lichten uit|Zgaś światła|Zhasni světla|Погаси свет|Погаси світло|熄灯|ライツアウト|أطفئ الأنوار|خاموشی چراغ‌ها
🧰 My Chests|🧰 Meine Truhen|🧰 Mes coffres|🧰 Mis cofres|🧰 I miei forzieri|🧰 Os meus baús|🧰 Mijn schatkisten|🧰 Moje skrzynie|🧰 Moje truhly|🧰 Мои сундуки|🧰 Мої скрині|🧰 我的宝箱|🧰 マイ宝箱|🧰 صناديقي|🧰 صندوقچه‌های من
Wooden Chest|Holztruhe|Coffre en bois|Cofre de madera|Forziere di legno|Baú de madeira|Houten schatkist|Drewniana skrzynia|Dřevěná truhla|Деревянный сундук|Дерев’яна скриня|木宝箱|木の宝箱|صندوق خشبي|صندوقچه چوبی
Notebook Chest|Hefttruhe|Coffre du cahier|Cofre del cuaderno|Forziere del quaderno|Baú do caderno|Schriftkist|Skrzynia zeszytów|Sešitová truhla|Сундук тетрадей|Скриня зошитів|笔记本宝箱|ノートの宝箱|صندوق الدفاتر|صندوقچه دفتر
Library Chest|Bibliothekstruhe|Coffre de la bibliothèque|Cofre de la biblioteca|Forziere della biblioteca|Baú da biblioteca|Bibliotheekkist|Skrzynia biblioteczna|Knihovní truhla|Библиотечный сундук|Бібліотечна скриня|图书馆宝箱|図書館の宝箱|صندوق المكتبة|صندوقچه کتابخانه
Lab Chest|Labortruhe|Coffre du laboratoire|Cofre del laboratorio|Forziere del laboratorio|Baú do laboratório|Laboratoriumkist|Skrzynia laboratoryjna|Laboratorní truhla|Лабораторный сундук|Лабораторна скриня|实验室宝箱|研究室の宝箱|صندوق المختبر|صندوقچه آزمایشگاه
Observatory Chest|Sternwartentruhe|Coffre de l’observatoire|Cofre del observatorio|Forziere dell’osservatorio|Baú do observatório|Sterrenwachtkist|Skrzynia obserwatorium|Truhla z hvězdárny|Сундук обсерватории|Скриня обсерваторії|天文台宝箱|天文台の宝箱|صندوق المرصد|صندوقچه رصدخانه
Golden Podium Chest|Goldene Podiumstruhe|Coffre du podium doré|Cofre del podio dorado|Forziere del podio d’oro|Baú do pódio dourado|Gouden podiumkist|Skrzynia złotego podium|Truhla zlatých stupňů|Сундук золотого пьедестала|Скриня золотого п’єдесталу|金色领奖台宝箱|黄金の表彰台の宝箱|صندوق المنصة الذهبية|صندوقچه سکوی طلایی
Common|Gewöhnlich|Commun|Común|Comune|Comum|Gewoon|Pospolity|Běžné|Обычный|Звичайний|普通|コモン|عادي|معمولی
Uncommon|Ungewöhnlich|Peu commun|Poco común|Non comune|Incomum|Ongewoon|Niepospolity|Neobvyklé|Необычный|Незвичайний|优秀|アンコモン|غير شائع|غیرمعمول
Rare|Selten|Rare|Raro|Raro|Raro|Zeldzaam|Rzadki|Vzácné|Редкий|Рідкісний|稀有|レア|نادر|کمیاب
Very Rare|Sehr selten|Très rare|Muy raro|Molto raro|Muito raro|Zeer zeldzaam|Bardzo rzadki|Velmi vzácné|Очень редкий|Дуже рідкісний|非常稀有|ベリーレア|نادر جدًا|بسیار کمیاب
Epic|Episch|Épique|Épico|Epico|Épico|Episch|Epicki|Epické|Эпический|Епічний|史诗|エピック|ملحمي|حماسی
Legendary|Legendär|Légendaire|Legendario|Leggendario|Lendário|Legendarisch|Legendarny|Legendární|Легендарный|Легендарний|传说|レジェンド|أسطوري|افسانه‌ای
Streak|Serie|Série|Racha|Serie|Sequência|Reeks|Seria|Série|Серия|Серія|连续天数|連続記録|السلسلة|زنجیره
🔊 Try sound|🔊 Ton testen|🔊 Tester le son|🔊 Probar sonido|🔊 Prova il suono|🔊 Testar som|🔊 Geluid testen|🔊 Wypróbuj dźwięk|🔊 Vyzkoušet zvuk|🔊 Проверить звук|🔊 Перевірити звук|🔊 试听声音|🔊 音を試す|🔊 تجربة الصوت|🔊 آزمایش صدا
Goal & Reminders|Ziel & Erinnerungen|Objectif et rappels|Objetivo y recordatorios|Obiettivo e promemoria|Objetivo e lembretes|Doel en herinneringen|Cel i przypomnienia|Cíl a připomínky|Цель и напоминания|Ціль і нагадування|目标与提醒|目標とリマインダー|الهدف والتذكيرات|هدف و یادآورها
Trophy Room|Pokalzimmer|Salle des trophées|Sala de trofeos|Sala dei trofei|Sala de troféus|Trofeeënkamer|Sala trofeów|Síň trofejí|Зал трофеев|Зала трофеїв|奖杯室|トロフィールーム|غرفة الكؤوس|تالار جام‌ها
New trophy:|Neuer Pokal:|Nouveau trophée :|Nuevo trofeo:|Nuovo trofeo:|Novo troféu:|Nieuwe trofee:|Nowe trofeum:|Nová trofej:|Новый трофей:|Новий трофей:|新奖杯：|新しいトロフィー：|كأس جديدة:|جام جدید:
✓ Earned|✓ Verdient|✓ Obtenu|✓ Conseguido|✓ Ottenuto|✓ Conquistado|✓ Behaald|✓ Zdobyte|✓ Získáno|✓ Получено|✓ Отримано|✓ 已获得|✓ 獲得済み|✓ تم الحصول عليه|✓ به دست آمد
Letter Wheel|Buchstabenrad|Roue des lettres|Rueda de letras|Ruota delle lettere|Roda das letras|Letterwiel|Koło liter|Kolo písmen|Колесо букв|Колесо літер|字母转盘|文字ホイール|عجلة الحروف|چرخ حروف
⭐ Bonus|⭐ Bonus|⭐ Bonus|⭐ Extra|⭐ Bonus|⭐ Bónus|⭐ Bonus|⭐ Bonus|⭐ Bonus|⭐ Бонус|⭐ Бонус|⭐ 奖励|⭐ ボーナス|⭐ إضافي|⭐ جایزه
✓ Submit|✓ Prüfen|✓ Valider|✓ Comprobar|✓ Conferma|✓ Confirmar|✓ Bevestig|✓ Zatwierdź|✓ Potvrdit|✓ Готово|✓ Готово|✓ 确认|✓ 決定|✓ تأكيد|✓ تأیید
🔀 Shuffle|🔀 Mischen|🔀 Mélanger|🔀 Mezclar|🔀 Mescola|🔀 Baralhar|🔀 Husselen|🔀 Tasuj|🔀 Zamíchat|🔀 Мешать|🔀 Змішати|🔀 打乱|🔀 シャッフル|🔀 خلط|🔀 درهم کن
💡 Hint|💡 Tipp|💡 Indice|💡 Pista|💡 Aiuto|💡 Dica|💡 Hint|💡 Wskazówka|💡 Nápověda|💡 Подсказка|💡 Підказка|💡 提示|💡 ヒント|💡 تلميح|💡 راهنما
Classic|Klassisch|Classique|Clásico|Classica|Clássico|Klassiek|Klasyka|Klasika|Классика|Класика|经典|クラシック|كلاسيكي|کلاسیک
Boxes|Kisten|Caisses|Cajas|Casse|Caixas|Kisten|Skrzynki|Bedny|Ящики|Ящики|方块|ブロック|صناديق|جعبه‌ها
Walls|Mauern|Murs|Muros|Muri|Muros|Muren|Mury|Zdi|Стены|Стіни|墙壁|壁|جدران|دیوارها
Maze|Labyrinth|Labyrinthe|Laberinto|Labirinto|Labirinto|Doolhof|Labirynt|Bludiště|Лабиринт|Лабіринт|迷宫|迷路|متاهة|هزارتو
Endless|Endlos|Infini|Infinito|Infinito|Infinito|Eindeloos|Bez końca|Nekonečno|Бесконечно|Без меж|无尽|エンドレス|بلا نهاية|بی‌پایان
Mixed|Gemischt|Mélange|Variado|Misto|Misto|Gemengd|Mieszane|Směs|Разное|Різне|混合|ミックス|منوّع|ترکیبی
Volume|Lautstärke|Volume|Volumen|Volume|Volume|Volume|Głośność|Hlasitost|Громкость|Гучність|音量|音量|مستوى الصوت|بلندی صدا
Rain|Regen|Pluie|Lluvia|Pioggia|Chuva|Regen|Deszcz|Déšť|Дождь|Дощ|雨声|雨|مطر|باران
Fireplace|Kamin|Cheminée|Chimenea|Camino|Lareira|Haard|Kominek|Krb|Камин|Камін|壁炉|暖炉|مدفأة|شومینه
Focus tone|Fokuston|Son de concentration|Tono de enfoque|Tono di concentrazione|Tom de foco|Focustoon|Dźwięk skupienia|Tón soustředění|Тон фокуса|Тон фокусу|专注音|集中トーン|نغمة التركيز|آوای تمرکز
Weather|Wetter|Météo|Clima|Meteo|Tempo|Weer|Pogoda|Počasí|Погода|Погода|天气|天気|الطقس|آب‌وهوا
Room layout|Einrichtung|Aménagement|Decoración|Arredamento|Decoração|Inrichting|Wystrój|Zařízení|Обстановка|Обстановка|房间布置|部屋づくり|ترتيب الغرفة|چیدمان اتاق
General|Allgemein|Général|General|Generale|Geral|Algemeen|Ogólne|Obecné|Общие|Загальні|通用|一般|عام|عمومی
Notifications|Benachrichtigungen|Notifications|Notificaciones|Notifiche|Notificações|Meldingen|Powiadomienia|Oznámení|Уведомления|Сповіщення|通知|通知|الإشعارات|اعلان‌ها
Ask|Fragen|Demander|Preguntar|Chiedi|Perguntar|Vragen|Pytaj|Ptát se|Спрашивать|Питати|询问|確認する|اسأل|بپرس
Always|Immer|Toujours|Siempre|Sempre|Sempre|Altijd|Zawsze|Vždy|Всегда|Завжди|始终|常に|دائمًا|همیشه
Test|Testen|Tester|Probar|Prova|Testar|Testen|Testuj|Vyzkoušet|Проверить|Тест|测试|試す|تجربة|آزمایش
Game|Partie|Partie|Partida|Partita|Partida|Partij|Partia|Partie|Партия|Партія|对局|対局|مباراة|بازی
Puzzle|Rätsel|Problème|Problema|Problema|Problema|Puzzel|Zadanie|Úloha|Задача|Задача|残局题|詰め問題|لغز|معما
Difficulty|Schwierigkeit|Difficulté|Dificultad|Difficoltà|Dificuldade|Moeilijkheid|Poziom|Obtížnost|Сложность|Складність|难度|難易度|الصعوبة|سختی
Time|Zeit|Temps|Tiempo|Tempo|Tempo|Tijd|Czas|Čas|Время|Час|时间|時間|الوقت|زمان
Your pieces|Deine Figuren|Tes pièces|Tus piezas|I tuoi pezzi|As tuas peças|Jouw stukken|Twoje bierki|Tvé figury|Твои фигуры|Твої фігури|你的棋子|あなたの駒|قطعك|مهره‌های تو
Computer|Computer|Ordinateur|Ordenador|Computer|Computador|Computer|Komputer|Počítač|Компьютер|Комп’ютер|电脑|パソコン|حاسوب|رایانه
Laptop|Laptop|Ordinateur portable|Portátil|Portatile|Portátil|Laptop|Laptop|Notebook|Ноутбук|Ноутбук|笔记本电脑|ノートパソコン|حاسوب محمول|لپ‌تاپ
Focus|Fokus|Concentration|Enfoque|Focus|Foco|Focus|Skupienie|Soustředění|Фокус|Фокус|专注|集中|تركيز|تمرکز
Checkmate|Schachmatt|Échec et mat|Jaque mate|Scacco matto|Xeque-mate|Schaakmat|Szach-mat|Šach mat|Шах и мат|Шах і мат|将死|チェックメイト|كش مات|کیش و مات
King Me|Damenmacher|Dame !|¡Dama!|Dama!|Dama!|Dam!|Damka!|Dáma!|В дамки!|У дамки!|升王|キング昇格|ملك الداما|شاهِ چکرز
Close Call|Knapp entkommen|De justesse|Por los pelos|Per un pelo|Por um triz|Op het nippertje|O włos|O vlásek|На волоске|На волосині|死里逃生|間一髪|نجاة بأعجوبة|جان سالم
PLANT|BLUME|FLEUR|LIBRO|LIBRO|LIVRO|BLOEM|KWIAT|KNIHA|КНИГА|КНИГА|学而不厌|さくらもち|كتابي|کتابی
''')
