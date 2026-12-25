// The interface in four languages. The Hungarian text itself is the key, so the
// code and the data tables stay readable; {0}, {1}… are filled in.
//   L('Kör')  L('{0}. hely', 2)
export const LANGS = { hu: 'Magyar', en: 'English', de: 'Deutsch', it: 'Italiano' };
const LOCALES = { hu: 'hu-HU', en: 'en-GB', de: 'de-DE', it: 'it-IT' };

// Hungarian: [English, German, Italian]
const T = {
    // ---- menu
    'Halálfutam': ['Void Race', 'Void Race', 'Void Race'],
    'Versenypálya': ['Race track', 'Rennstrecke', 'Pista'],
    'Játékmód': ['Game mode', 'Spielmodus', 'Modalità'],
    'Kampány': ['Campaign', 'Kampagne', 'Campagna'],
    'Szabad futam': ['Free race', 'Freies Rennen', 'Gara libera'],
    'Pálya': ['Track', 'Strecke', 'Pista'],
    'Napszak': ['Time of day', 'Tageszeit', 'Ora del giorno'],
    'Éjszaka': ['Night', 'Nacht', 'Notte'],
    'Alkony': ['Dusk', 'Dämmerung', 'Tramonto'],
    'Nappal': ['Day', 'Tag', 'Giorno'],
    'Körök': ['Laps', 'Runden', 'Giri'],
    'Ellenfelek': ['Opponents', 'Gegner', 'Avversari'],
    'Kezdő': ['Rookie', 'Anfänger', 'Novellino'],
    'Kemény': ['Tough', 'Hart', 'Duro'],
    'Halálos': ['Deadly', 'Tödlich', 'Letale'],
    'Kocsi': ['Car', 'Auto', 'Auto'],
    'Előző kocsi': ['Previous car', 'Voriges Auto', 'Auto precedente'],
    'Következő kocsi': ['Next car', 'Nächstes Auto', 'Auto successiva'],
    'Induló felszerelés': ['Starting gear', 'Startausrüstung', 'Dotazione iniziale'],
    '{0} / {1} hely': ['{0} / {1} slots', '{0} / {1} Plätze', '{0} / {1} posti'],
    '{0}: kevesebb': ['{0}: fewer', '{0}: weniger', '{0}: meno'],
    '{0}: több': ['{0}: more', '{0}: mehr', '{0}: di più'],
    'Rajt': ['Start', 'Start', 'Via'],
    'Betöltés…': ['Loading…', 'Wird geladen…', 'Caricamento…'],
    'Nem sikerült betölteni a játékot. Frissítsd az oldalt.': ['The game failed to load. Please refresh the page.', 'Das Spiel konnte nicht geladen werden. Bitte lade die Seite neu.', 'Impossibile caricare il gioco. Ricarica la pagina.'],
    'Zárva': ['Locked', 'Gesperrt', 'Bloccata'],
    'Cél: lődd szét a tankert, vagy bénítsd meg, és maradj mellette, amíg a tiéd lesz.': ['Goal: blow up the tanker, or cripple it and stay beside it until it is yours.', 'Ziel: Zerstöre den Tanker, oder leg ihn lahm und bleib neben ihm, bis er dir gehört.', "Obiettivo: distruggi l'autocisterna, oppure mettila fuori uso e restale accanto finché non è tua."],
    'Cél: győzd le a Vaskirálynőt.': ['Goal: defeat the Iron Queen.', 'Ziel: Besiege die Eiserne Königin.', 'Obiettivo: sconfiggi la Regina di Ferro.'],
    'Nyersz, ha elsőként érsz célba, vagy ha egyedül maradsz talpon.': ['Win by finishing first, or by being the last one running.', 'Du gewinnst als Erster im Ziel oder als letzter Überlebender.', "Vinci se arrivi primo o se resti l'unico in gara."],
    'Extrákat csak te vehetsz fel.': ['Only you can pick up extras.', 'Nur du kannst Extras aufsammeln.', 'Solo tu puoi raccogliere gli extra.'],
    'Legjobb köröd itt: {0}': ['Your best lap here: {0}', 'Deine beste Runde hier: {0}', 'Il tuo miglior giro qui: {0}'],
    // ---- campaign card
    'Teljesítve': ['Done', 'Geschafft', 'Completata'],
    'Jutalom: {0}': ['Reward: {0}', 'Belohnung: {0}', 'Premio: {0}'],
    'Vissza': ['Back', 'Zurück', 'Indietro'],
    'Új kampány': ['New campaign', 'Neue Kampagne', 'Nuova campagna'],
    'Biztos? A pénz és a fejlesztések elvesznek': ['Sure? Your money and upgrades will be lost', 'Sicher? Geld und Upgrades gehen verloren', 'Sicuro? Perderai soldi e potenziamenti'],
    'Mindenki itt kezdi. Aki túléli, kap munkát.': ['Everyone starts here. Those who survive get work.', 'Hier fängt jeder an. Wer überlebt, bekommt Arbeit.', 'Tutti cominciano da qui. Chi sopravvive trova lavoro.'],
    'A dokkok urai új sofőrt keresnek.': ['The dock bosses are looking for a new driver.', 'Die Herren der Docks suchen einen neuen Fahrer.', 'I padroni dei moli cercano un nuovo pilota.'],
    'Alkatrész kell? A Roncstelepen harcolni kell érte.': ['Need parts? At the Scrapyard you fight for them.', 'Du brauchst Teile? Auf dem Schrottplatz musst du darum kämpfen.', 'Servono ricambi? Allo Sfasciacarrozze bisogna lottare.'],
    'A Vaskirálynő üzemanyagot szállít. Vedd el tőle, vagy gyújtsd fel.': ['The Iron Queen is moving fuel. Take it from her, or burn it.', 'Die Eiserne Königin transportiert Treibstoff. Nimm ihn ihr ab oder zünde ihn an.', 'La Regina di Ferro trasporta carburante. Prendiglielo, o dagli fuoco.'],
    'Most már tudja a nevedet. A kanyonban várnak rád.': ['Now she knows your name. They are waiting in the canyon.', 'Jetzt kennt sie deinen Namen. Im Canyon warten sie auf dich.', 'Ora conosce il tuo nome. Ti aspettano nel canyon.'],
    'A Zöld pokolból nem mindenki talál ki.': ['Not everyone finds a way out of the Green Hell.', 'Nicht jeder findet aus der Grünen Hölle heraus.', "Non tutti trovano l'uscita dall'Inferno Verde."],
    'Az utolsó hajója. A fedélzetén át vezet a legrövidebb út.': ['Her last ship. The shortest way leads across its deck.', 'Ihr letztes Schiff. Der kürzeste Weg führt über das Deck.', 'La sua ultima nave. La via più breve passa sul ponte.'],
    'A Vastrón. Ő vagy te.': ['The Throne of Iron. Her or you.', 'Der Eisenthron. Sie oder du.', 'Il Trono di Ferro. O lei, o tu.'],
    // ---- main screen
    '{0}. állomás / {1}': ['Stage {0} / {1}', 'Etappe {0} / {1}', 'Tappa {0} / {1}'],
    'Eredeti': ['Original', 'Original', 'Originale'], 'Tükrözött': ['Mirrored', 'Gespiegelt', 'Speculare'], 'Visszafelé': ['Reversed', 'Rückwärts', 'Al contrario'], 'Tükrözött, visszafelé': ['Mirrored, reversed', 'Gespiegelt, rückwärts', 'Speculare, al contrario'],
    'Változat': ['Version', 'Variante', 'Versione'], 'Hossz': ['Length', 'Länge', 'Lunghezza'], 'Fődíj': ['Top prize', 'Hauptpreis', 'Premio'],
    'Előző': ['previous', 'zurück', 'precedente'], 'Következő érték': ['next', 'weiter', 'successivo'], 'Előző pályák': ['Previous tracks', 'Vorige Strecken', 'Piste precedenti'], 'További pályák': ['More tracks', 'Weitere Strecken', 'Altre piste'],
    'Cél: legalább {0}. hely.': ['Goal: place {0} or better.', 'Ziel: mindestens Platz {0}.', 'Obiettivo: almeno {0}° posto.'],
    'Végigjátszottad a kampányt. A Vaskirálynő visszavágót kér, a szabad futamban pedig minden pálya nyitva áll.': ['You finished the campaign. The Iron Queen wants a rematch, and every track is open in free races.', 'Kampagne geschafft. Die Eiserne Königin will eine Revanche, und im freien Rennen sind alle Strecken offen.', 'Hai finito la campagna. La Regina di Ferro vuole la rivincita e nelle gare libere tutte le piste sono aperte.'],
    ' Végigjátszottad a kampányt! Szabad futamban mostantól minden pálya elérhető, tükrözve és visszafelé is.': [' You finished the campaign! Every track is now open in free races, mirrored and reversed too.', ' Kampagne geschafft! Im freien Rennen sind jetzt alle Strecken offen, auch gespiegelt und rückwärts.', ' Hai finito la campagna! Nelle gare libere ora ci sono tutte le piste, anche speculari e al contrario.'],
    'Garázs ›': ['Garage ›', 'Garage ›', 'Garage ›'], 'Menü': ['Menu', 'Menü', 'Menu'], 'Fejlesztés': ['Upgrades', 'Upgrades', 'Potenziamenti'], 'Felszerelés': ['Gear', 'Ausrüstung', 'Dotazione'],
    'Fejlesztés: {0} / {1}': ['Upgrades: {0} / {1}', 'Upgrades: {0} / {1}', 'Potenziamenti: {0} / {1}'], 'Új kocsi vár a garázsban!': ['A new car awaits in the garage!', 'Neues Auto in der Garage!', "Nuova auto in garage!"],
    'A pénz és a kocsik közösek a kampányban és a szabad futamban.': ['Money and cars are shared by the campaign and free races.', 'Geld und Autos gelten für Kampagne und freies Rennen.', 'Soldi e auto valgono per la campagna e le gare libere.'],
    'Ismerős út, csak most szembe a széllel. Bizonyítsd, hogy nem szerencse volt.': ['A familiar road, now against the wind. Prove it was no luck.', 'Bekannte Straße, diesmal gegen den Wind. Zeig, dass es kein Glück war.', 'Strada nota, ma ora controvento. Dimostra che non era fortuna.'],
    'A túlparti dokkok az ő embereié. Tükörképe a réginek, csak itt lőnek is.': ['The docks across the water belong to her people. A mirror image, but here they shoot.', 'Die Docks am anderen Ufer gehören ihren Leuten. Ein Spiegelbild, nur wird hier geschossen.', "I moli sull'altra riva sono dei suoi uomini. Uno specchio dei vecchi, ma qui sparano."],
    'Valaki eladott. A Roncstelepen hátulról érkezel, és nem kopogsz.': ['Somebody sold you out. You enter the Scrapyard from behind, and you do not knock.', 'Jemand hat dich verraten. Du kommst von hinten auf den Schrottplatz, ohne anzuklopfen.', 'Qualcuno ti ha tradito. Entri dallo Sfasciacarrozze sul retro, senza bussare.'],
    'Északon sosem lett vége a télnek. A bombák egy része még vár.': ['In the north the winter never ended. Some of the bombs are still waiting.', 'Im Norden endete der Winter nie. Manche Bomben warten noch.', "Al nord l'inverno non è mai finito. Alcune bombe aspettano ancora."],
    'Lezárta a kanyont. Marad a visszaút, árral szemben.': ['She has sealed the canyon. Only the way back is left, against the flow.', 'Sie hat den Canyon gesperrt. Es bleibt der Rückweg, gegen den Strom.', 'Ha chiuso il canyon. Resta la via del ritorno, controcorrente.'],
    'Az ő kútjai, az ő emberei. Vedd el tőle, ami hajtja.': ['Her wells, her people. Take what drives her.', 'Ihre Quellen, ihre Leute. Nimm ihr, was sie antreibt.', 'I suoi pozzi, i suoi uomini. Toglile ciò che la muove.'],
    'A dzsungel másik oldala. Itt még a térkép is hazudik.': ['The other side of the jungle. Here even the map lies.', 'Die andere Seite des Dschungels. Hier lügt sogar die Karte.', 'L’altro lato della giungla. Qui mente perfino la mappa.'],
    'A jégen át a várához. Innen már csak egy kapu van hátra.': ['Across the ice to her fortress. Only one gate is left after this.', 'Übers Eis zu ihrer Festung. Danach bleibt nur noch ein Tor.', 'Sul ghiaccio fino alla sua fortezza. Dopo resta un solo cancello.'],
    'Nukleáris tél': ['Nuclear Winter', 'Nuklearer Winter', 'Inverno Nucleare'], 'Hó, tükörjég és fel nem robbant bombák. Aki itt kapkod, az csúszik.': ['Snow, black ice and unexploded bombs. Rush here and you slide.', 'Schnee, Glatteis und Blindgänger. Wer hier hetzt, der rutscht.', 'Neve, ghiaccio e bombe inesplose. Chi ha fretta, scivola.'],
    'Sugárzó vízbe estél: −{0} életerő': ['You fell in radioactive water: −{0} health', 'In verstrahltes Wasser gefallen: −{0} Leben', 'Sei finito in acqua radioattiva: −{0} salute'],
    'Halott város': ['Dead City', 'Tote Stadt', 'Città Morta'],
    'Derékszögű utcák, magas házak. Fékezz és kormányozz egyszerre: a kocsi farral fordul.': ['Square streets, tall houses. Brake and steer at once and the tail swings round.', 'Rechtwinklige Straßen, hohe Häuser. Bremsen und lenken zugleich: Das Heck schwenkt herum.', 'Strade ad angolo retto, palazzi alti. Frena e sterza insieme: la coda gira.'],
    'A város üres, az utcák nem. Itt a fék fegyver: aki farral fordul, az él.': ['The city is empty, its streets are not. Your brake is a weapon here: drift or die.', 'Die Stadt ist leer, die Straßen nicht. Hier ist die Bremse eine Waffe: Wer driftet, überlebt.', "La città è vuota, le strade no. Qui il freno è un'arma: chi va in derapata sopravvive."],
    'A királynő átrendezte a várost. Minden, ami jobbra volt, most balra van.': ['The queen has rearranged the city. All that was right is now left.', 'Die Königin hat die Stadt umgebaut. Was rechts war, ist jetzt links.', 'La regina ha ridisposto la città. Ciò che era a destra ora è a sinistra.'],
    'Fegyverhely: {0}': ['Slots: {0}', 'Plätze: {0}', 'Posti: {0}'],
    // ---- garage
    'Végsebesség': ['Top speed', 'Höchsttempo', 'Velocità'],
    'Tapadás': ['Grip', 'Haftung', 'Aderenza'],
    'Életerő': ['Health', 'Leben', 'Salute'],
    'Tömeg': ['Weight', 'Gewicht', 'Peso'],
    'Még nem a tiéd': ['Not yours yet', 'Noch nicht deins', 'Non è ancora tua'],
    'A(z) {0}. állomás teljesítéséért jár: {1}.': ['You win it by completing stage {0}: {1}.', 'Du gewinnst es in Etappe {0}: {1}.', 'La vinci completando la tappa {0}: {1}.'],
    'Max': ['Max', 'Max', 'Max'],
    '{0} fejlesztése, {1}': ['Upgrade {0}, {1}', '{0} verbessern, {1}', 'Potenzia {0}, {1}'],
    '{0}: a legmagasabb szinten': ['{0}: at the highest level', '{0}: höchste Stufe', '{0}: livello massimo'],
    'Motor': ['Engine', 'Motor', 'Motore'], 'Végsebesség és gyorsulás': ['Top speed and acceleration', 'Höchsttempo und Beschleunigung', 'Velocità e accelerazione'],
    'Gumik': ['Tyres', 'Reifen', 'Gomme'], 'Tapadás, úton és azon kívül': ['Grip, on and off the road', 'Haftung auf und neben der Straße', 'Aderenza, su strada e fuori'],
    'Páncél': ['Armour', 'Panzerung', 'Corazza'], 'Több életerő': ['More health', 'Mehr Leben', 'Più salute'],
    'Géppuska': ['Machine gun', 'Maschinengewehr', 'Mitragliatrice'], 'Nagyobb sebzés': ['More damage', 'Mehr Schaden', 'Più danni'],
    'Döfőorr': ['Ram', 'Rammsporn', 'Ariete'], 'Frontális ütközésnél te sebzel': ['You deal the damage head-on', 'Frontal teilst du den Schaden aus', 'Negli scontri frontali i danni li fai tu'],
    'Darázs': ['Hornet', 'Hornisse', 'Calabrone'], 'Kicsi, fürge, papírvékony.': ['Small, nimble, paper-thin.', 'Klein, flink, hauchdünn.', 'Piccola, agile, sottile come carta.'],
    'Vörös Démon': ['Red Demon', 'Roter Dämon', 'Demone Rosso'], 'A leggyorsabb egyenesben.': ['The fastest on a straight.', 'Die Schnellste auf der Geraden.', 'La più veloce in rettilineo.'],
    'Rozsdafarkas': ['Rust Wolf', 'Rostwolf', 'Lupo Rugginoso'], 'Ketrecbe zárt mindenes.': ['A caged all-rounder.', 'Allrounder im Käfig.', 'Tuttofare in gabbia.'],
    'Acélököl': ['Steel Fist', 'Stahlfaust', "Pugno d'Acciaio"], 'Páncélozott versenygép.': ['An armoured racer.', 'Gepanzerter Rennwagen.', 'Bolide corazzato.'],
    'Dögkeselyű': ['Vulture', 'Aasgeier', 'Avvoltoio'], 'Nehéz, és meg is mutatja.': ['Heavy, and it shows.', 'Schwer, und das zeigt er auch.', 'Pesante, e lo dimostra.'],
    'Behemót': ['Behemoth', 'Behemoth', 'Behemoth'], 'Lassú. De ki állítja meg?': ['Slow. But who will stop it?', 'Langsam. Aber wer hält ihn auf?', 'Lento. Ma chi lo ferma?'],
    'Követő rakéta': ['Homing rocket', 'Lenkrakete', 'Razzo a ricerca'], 'Rakéta': ['Rocket', 'Rakete', 'Razzo'],
    'Akna': ['Mine', 'Mine', 'Mina'], 'Olajfolt': ['Oil slick', 'Ölfleck', "Macchia d'olio"], 'Olaj': ['Oil', 'Öl', 'Olio'],
    'Nitró': ['Nitro', 'Nitro', 'Nitro'], 'Lőszer': ['Ammo', 'Munition', 'Munizioni'], 'Javítás': ['Repair', 'Reparatur', 'Riparazione'], 'Pajzs': ['Shield', 'Schild', 'Scudo'],
    // ---- tracks
    'Dokkváros': ['Dock City', 'Hafenstadt', 'Città dei Moli'], 'Konténerek, sikátorok és egy medence, amit át lehet ugratni.': ['Containers, alleys and a basin you can jump.', 'Container, Gassen und ein Becken zum Überspringen.', 'Container, vicoli e una darsena da saltare.'],
    'Vörös kanyon': ['Red Canyon', 'Roter Canyon', 'Canyon Rosso'], 'Hosszú egyenesek, sziklafalak, és egy folyó, ami nem bocsát meg.': ['Long straights, rock walls and an unforgiving river.', 'Lange Geraden, Felswände und ein Fluss, der nichts verzeiht.', 'Lunghi rettilinei, pareti di roccia e un fiume che non perdona.'],
    'Roncstelep': ['Scrapyard', 'Schrottplatz', 'Sfasciacarrozze'], 'Szűk kanyarok roncshalmok közt. Itt végzi, aki lassú.': ['Tight bends between heaps of wrecks. The slow end up here.', 'Enge Kurven zwischen Wrackhaufen. Hier endet, wer langsam ist.', 'Curve strette tra cumuli di rottami. I lenti finiscono qui.'],
    'Tankerkikötő': ['Tanker Harbour', 'Tankerhafen', 'Porto Petroli'], 'Konténerek és tartályok. Aki mer, a tanker fedélzetén vág át, és az orráról ugrik partra.': ['Containers and tanks. The bold cut across the tanker\'s deck and leap ashore from its bow.', 'Container und Tanks. Wer sich traut, fährt übers Tankerdeck und springt vom Bug an Land.', 'Container e serbatoi. Chi osa taglia sul ponte della petroliera e salta a riva dalla prua.'],
    'Csontsivatag': ['Bone Desert', 'Knochenwüste', "Deserto d'Ossa"], 'Gyors, széles ívek homokkő falak közt. Itt számít a végsebesség.': ['Fast, wide curves between sandstone walls. Top speed counts here.', 'Schnelle, weite Bögen zwischen Sandsteinwänden. Hier zählt das Höchsttempo.', 'Curve ampie e veloci tra pareti di arenaria. Qui conta la velocità.'],
    'Zöld pokol': ['Green Hell', 'Grüne Hölle', 'Inferno Verde'], 'Kígyózó út a dzsungelben, romok, hidak és egy folyóugrás.': ['A winding jungle road with ruins, bridges and a river jump.', 'Kurvige Dschungelstraße mit Ruinen, Brücken und einem Flusssprung.', 'Strada tortuosa nella giungla, rovine, ponti e un salto sul fiume.'],
    'Olajmező': ['Oil Field', 'Ölfeld', 'Campo Petrolifero'], 'Bólogató kutak, lángoló fáklyák, és egy olajtó, amit át kell ugratni.': ['Nodding pumps, burning flares and an oil lake to jump.', 'Nickende Pumpen, lodernde Fackeln und ein Ölsee zum Überspringen.', 'Pompe oscillanti, torce in fiamme e un lago di petrolio da saltare.'],
    'Konvojtámadás': ['Convoy Raid', 'Konvoi-Überfall', 'Assalto al Convoglio'], 'Széles országút, egy tanker és hét kísérő. Robbantsd fel, vagy foglald el.': ['A wide highway, a tanker and seven escorts. Blow it up or capture it.', 'Breite Landstraße, ein Tanker und sieben Begleiter. Spreng ihn oder erobere ihn.', "Una strada larga, un'autocisterna e sette scorte. Falla saltare o catturala."],
    'Vastrón': ['Throne of Iron', 'Eisenthron', 'Trono di Ferro'], 'A Vaskirálynő saját pályája. Egyikőtök itt marad.': ["The Iron Queen's own track. One of you stays here.", 'Die eigene Strecke der Eisernen Königin. Einer von euch bleibt hier.', 'La pista della Regina di Ferro. Uno di voi resterà qui.'],
    // ---- foes
    'Tanker': ['Tanker', 'Tanker', 'Autocisterna'], 'Döfő': ['Rammer', 'Rammer', 'Ariete'], 'Gépágyús': ['Gunner', 'Schütze', 'Cannoniere'], 'Rakétás': ['Rocketeer', 'Raketenwerfer', 'Lanciarazzi'],
    'Aknarakó': ['Minelayer', 'Minenleger', 'Posamine'], 'Lángszórós': ['Flamer', 'Flammenwerfer', 'Lanciafiamme'], 'Szerelő': ['Mechanic', 'Mechaniker', 'Meccanico'], 'Vaskirálynő': ['Iron Queen', 'Eiserne Königin', 'Regina di Ferro'],
    // ---- settings
    'Beállítások': ['Settings', 'Einstellungen', 'Impostazioni'],
    'Nyelv': ['Language', 'Sprache', 'Lingua'],
    'Grafika': ['Graphics', 'Grafik', 'Grafica'],
    'Alacsony': ['Low', 'Niedrig', 'Bassa'], 'Közepes': ['Medium', 'Mittel', 'Media'], 'Magas': ['High', 'Hoch', 'Alta'],
    'Kisebb felbontás, a fények nem vetnek árnyékot. Lassabb telefonra.': ['Lower resolution, lights cast no shadows. For slower phones.', 'Geringere Auflösung, Lichter ohne Schatten. Für langsamere Handys.', 'Risoluzione più bassa, luci senza ombre. Per telefoni più lenti.'],
    'Kicsit kisebb felbontás, csak a te reflektorod vet árnyékot.': ['Slightly lower resolution, only your headlights cast shadows.', 'Etwas geringere Auflösung, nur deine Scheinwerfer werfen Schatten.', 'Risoluzione un po\' più bassa, solo i tuoi fari creano ombre.'],
    'Teljes felbontás, minden fény árnyékot vet.': ['Full resolution, every light casts shadows.', 'Volle Auflösung, alle Lichter werfen Schatten.', 'Risoluzione piena, ogni luce crea ombre.'],
    'Zene': ['Music', 'Musik', 'Musica'], 'Hang': ['Sound', 'Ton', 'Audio'], 'Menüanimáció': ['Menu animation', 'Menüanimation', 'Animazioni menu'],
    'Be': ['On', 'An', 'Sì'], 'Ki': ['Off', 'Aus', 'No'],
    'Hang be': ['Sound on', 'Ton an', 'Audio sì'], 'Hang ki': ['Sound off', 'Ton aus', 'Audio no'],
    'Kész': ['Done', 'Fertig', 'Fatto'],
    'Irányítás': ['Controls', 'Steuerung', 'Comandi'],
    'Amerre tolod': ['Point and go', 'Hinzeigen', 'Punta e vai'], 'Balra / jobbra': ['Left / right', 'Links / rechts', 'Sinistra / destra'],
    'A kocsi arra fordul, amerre a kart tolod a képernyőn. Magától gyorsít, és az éles kanyar előtt lassít.': ['The car turns the way you push the stick on the screen. It accelerates by itself and slows down for sharp bends.', 'Das Auto fährt dorthin, wohin du den Stick schiebst. Es beschleunigt selbst und bremst vor engen Kurven.', "L'auto va dove spingi la levetta sullo schermo. Accelera da sola e rallenta prima delle curve strette."],
    'A kar kormányként működik. A kocsi magától gyorsít, és az éles kanyar előtt lassít.': ['The stick works as a steering wheel. The car accelerates by itself and slows down for sharp bends.', 'Der Stick ist das Lenkrad. Das Auto beschleunigt selbst und bremst vor engen Kurven.', "La levetta fa da volante. L'auto accelera da sola e rallenta prima delle curve strette."],
    'géppuska': ['machine gun', 'Maschinengewehr', 'mitragliatrice'],
    'Gáz': ['Accelerate', 'Gas', 'Acceleratore'], 'Fék, tolatás': ['Brake, reverse', 'Bremse, rückwärts', 'Freno, retromarcia'], 'Balra': ['Left', 'Links', 'Sinistra'], 'Jobbra': ['Right', 'Rechts', 'Destra'], 'Kézifék': ['Handbrake', 'Handbremse', 'Freno a mano'],
    'Bal Shift': ['Left Shift', 'Shift links', 'Shift sinistro'], 'Jobb Shift': ['Right Shift', 'Shift rechts', 'Shift destro'], 'Space': ['Space', 'Leertaste', 'Spazio'],
    'Alapbillentyűk vissza': ['Reset to default keys', 'Standardtasten wiederherstellen', 'Ripristina tasti predefiniti'],
    'Kattints egy gombra, és nyomd meg az új billentyűt.': ['Click a button, then press the new key.', 'Klicke auf ein Feld und drücke die neue Taste.', 'Clicca un riquadro e premi il nuovo tasto.'],
    'Nyomd meg az új billentyűt. Esc: mégse, Delete: törlés.': ['Press the new key. Esc: cancel, Delete: clear.', 'Drücke die neue Taste. Esc: abbrechen, Entf: löschen.', 'Premi il nuovo tasto. Esc: annulla, Canc: rimuovi.'],
    'Ez a billentyű nem használható. Nyomj egy másikat.': ['That key cannot be used. Press another one.', 'Diese Taste ist nicht möglich. Drücke eine andere.', 'Questo tasto non si può usare. Premine un altro.'],
    'Innen átkerült: {0}.': ['Taken from: {0}.', 'Übernommen von: {0}.', 'Tolto da: {0}.'],
    'Ehhez most nincs billentyű: {0}.': ['No key is set for: {0}.', 'Keine Taste belegt für: {0}.', 'Nessun tasto per: {0}.'],
    '{0}, {1}. billentyű: {2}': ['{0}, key {1}: {2}', '{0}, Taste {1}: {2}', '{0}, tasto {1}: {2}'],
    // ---- briefing
    'Semmisítsd meg a tankert': ['Destroy the tanker', 'Zerstöre den Tanker', "Distruggi l'autocisterna"],
    'vagy ha már megbénult, maradj szorosan mellette 4 mp-ig, és a tiéd': ['or once it is crippled, stay right beside it for 4 s and it is yours', 'oder bleib, sobald er lahmgelegt ist, 4 s dicht neben ihm, dann gehört er dir', 'oppure, quando è fuori uso, restale attaccato per 4 s ed è tua'],
    'A Szerelő javítja a tankert: őt lődd ki először!': ['The Mechanic repairs the tanker: take him out first!', 'Der Mechaniker repariert den Tanker: Schalte ihn zuerst aus!', "Il Meccanico ripara l'autocisterna: elimina prima lui!"],
    'Győzd le a Vaskirálynőt': ['Defeat the Iron Queen', 'Besiege die Eiserne Königin', 'Sconfiggi la Regina di Ferro'],
    'Fél életerő alatt bedühödik. Extrákat csak te vehetsz fel.': ['Below half health she goes berserk. Only you can pick up extras.', 'Unter halber Lebenskraft wird sie rasend. Nur du kannst Extras aufsammeln.', 'Sotto metà salute si infuria. Solo tu puoi raccogliere gli extra.'],
    'Irányítás: ': ['Controls: ', 'Steuerung: ', 'Comandi: '],
    'a kart előre tolva teljes gáz, hátra húzva lassítasz, elengedve tartod a tempót.': ['push the stick forward for full throttle, pull back to slow down, let go to hold your speed.', 'Stick nach vorn für Vollgas, zurück zum Bremsen, loslassen hält das Tempo.', 'levetta avanti per il massimo gas, indietro per rallentare, rilasciata mantiene la velocità.'],
    '{0}: vezetés, {1}: géppuska, {2}: rakéta.': ['{0}: drive, {1}: machine gun, {2}: rocket.', '{0}: fahren, {1}: MG, {2}: Rakete.', '{0}: guida, {1}: mitragliatrice, {2}: razzo.'],
    'Koppints az induláshoz': ['Tap to go', 'Tippen zum Losfahren', 'Tocca per partire'],
    'Kattints vagy nyomj egy gombot az induláshoz': ['Click or press a key to go', 'Klicken oder Taste drücken zum Losfahren', 'Clicca o premi un tasto per partire'],
    // ---- race
    'Kör': ['Lap', 'Runde', 'Giro'], 'Idő': ['Time', 'Zeit', 'Tempo'], 'Ez a kör': ['This lap', 'Diese Runde', 'Questo giro'], 'Legjobb': ['Best', 'Beste', 'Migliore'], 'Tanker köre': ['Tanker lap', 'Tanker-Runde', 'Giro cisterna'],
    'Vissza az útra': ['Back to the road', 'Zurück zur Straße', 'Torna in strada'], 'Útra': ['Reset', 'Zurück', 'In strada'], 'Szünet': ['Pause', 'Pause', 'Pausa'],
    'TŰZ': ['FIRE', 'FEUER', 'FUOCO'], 'NITRÓ': ['NITRO', 'NITRO', 'NITRO'], 'FÉK': ['BRAKE', 'BREMSE', 'FRENO'], 'Fék, állva tolatás': ['Brake, reverse when stopped', 'Bremse, im Stand rückwärts', 'Freno, da fermo retromarcia'],
    '{0}.': ['{0}', '{0}.', '{0}°'], '{0} él': ['{0} alive', '{0} übrig', '{0} in vita'], '{0} mp': ['{0} s', '{0} s', '{0} s'], 'kísérő': ['escorts', 'Begleiter', 'scorte'],
    'elfoglalás: {0}%': ['capturing: {0}%', 'Eroberung: {0}%', 'cattura: {0}%'], 'megbénult': ['crippled', 'lahmgelegt', 'fuori uso'],
    'RAJT!': ['GO!', 'LOS!', 'VIA!'], 'KIESTÉL': ['WRECKED', 'RAUS!', 'ELIMINATO'], 'ELFOGLALTAD!': ['CAPTURED!', 'EROBERT!', 'CATTURATA!'], 'MEGVAN!': ['GOT IT!', 'ERLEDIGT!', 'FATTO!'], 'MEGLÓGOTT': ['IT GOT AWAY', 'ENTKOMMEN', 'FUGGITA'], 'CÉL!': ['FINISH!', 'ZIEL!', 'TRAGUARDO!'], 'EGYEDÜL MARADTÁL': ['LAST ONE STANDING', 'ALLEIN ÜBRIG', 'ULTIMO IN GARA'],
    'RAKÉTA KÖVET!': ['ROCKET INCOMING!', 'RAKETE IM ANFLUG!', 'RAZZO IN ARRIVO!'], 'ROSSZ IRÁNY!': ['WRONG WAY!', 'FALSCHE RICHTUNG!', 'CONTROMANO!'], 'Vissza az útra…': ['Back to the road…', 'Zurück zur Straße…', 'Si torna in strada…'],
    'Győzd le a Vaskirálynőt!': ['Defeat the Iron Queen!', 'Besiege die Eiserne Königin!', 'Sconfiggi la Regina di Ferro!'],
    'Semmisítsd meg, vagy gyengítsd le és foglald el!': ['Destroy it, or cripple and capture it!', 'Zerstöre ihn, oder schwäche und erobere ihn!', 'Distruggila, oppure indeboliscila e catturala!'],
    'Megbénult! Maradj szorosan mellette, és a tiéd.': ['Crippled! Stay right beside it and it is yours.', 'Lahmgelegt! Bleib dicht dran, dann gehört er dir.', 'Fuori uso! Restale attaccato ed è tua.'],
    '{0} szétlőtte: {1}': ['{0} shot up {1}', '{0} zerschoss {1}', '{0} ha crivellato {1}'], '{0} felrobbantotta: {1}': ['{0} blew up {1}', '{0} sprengte {1}', '{0} ha fatto saltare {1}'], '{0} összetörte: {1}': ['{0} smashed {1}', '{0} schrottete {1}', '{0} ha sfasciato {1}'], '{0} felgyújtotta: {1}': ['{0} torched {1}', '{0} verbrannte {1}', '{0} ha bruciato {1}'], '{0} a vízbe lökte: {1}': ['{0} drowned {1}', '{0} versenkte {1}', '{0} ha affondato {1}'],
    '{0} kiesett ({1})': ['{0} is out ({1})', '{0} ist raus ({1})', '{0} è fuori ({1})'],
    'robbanás': ['explosion', 'Explosion', 'esplosione'], 'ütközés': ['crash', 'Aufprall', 'scontro'], 'tűz': ['fire', 'Feuer', 'fuoco'], 'víz': ['water', 'Wasser', 'acqua'], 'esés': ['fall', 'Sturz', 'caduta'],
    'Kilőtted: {0}': ['You took out {0}', 'Ausgeschaltet: {0}', 'Hai eliminato {0}'],
    '{0}. kör: {1}': ['Lap {0}: {1}', 'Runde {0}: {1}', 'Giro {0}: {1}'], ', eddig a leggyorsabb': [', fastest so far', ', bisher die schnellste', ', il più veloce finora'], '. Utolsó kör!': ['. Last lap!', '. Letzte Runde!', '. Ultimo giro!'],
    '{0} célba ért': ['{0} finished', '{0} ist im Ziel', '{0} è al traguardo'],
    'Vízbe estél: −{0} életerő': ['You fell in the water: −{0} health', 'Ins Wasser gefallen: −{0} Leben', 'Sei finito in acqua: −{0} salute'], 'Olajtóba estél: −{0} életerő': ['You fell in the oil lake: −{0} health', 'In den Ölsee gefallen: −{0} Leben', 'Sei finito nel petrolio: −{0} salute'],
    '{0} fps · fiz {1} · rajz {2} ms': ['{0} fps · sim {1} · draw {2} ms', '{0} fps · Sim {1} · Bild {2} ms', '{0} fps · sim {1} · grafica {2} ms'],
    // ---- pause and results
    'Folytatás': ['Resume', 'Weiter', 'Riprendi'], 'Újrakezdés': ['Restart', 'Neu starten', 'Ricomincia'], 'Garázs': ['Garage', 'Garage', 'Garage'], 'Legjobb kör': ['Best lap', 'Beste Runde', 'Giro migliore'], 'Kilövés': ['Kills', 'Abschüsse', 'Eliminati'],
    'Új futam': ['New race', 'Neues Rennen', 'Nuova gara'], 'Újra': ['Again', 'Nochmal', 'Riprova'], 'Tovább': ['Continue', 'Weiter', 'Avanti'],
    'A tanker felrobbant': ['Tanker destroyed', 'Tanker zerstört', 'Autocisterna distrutta'], 'A tanker a tiéd': ['Tanker captured', 'Tanker erobert', 'Autocisterna catturata'], 'A Vaskirálynő bukása': ['Fall of the Iron Queen', 'Sturz der Eisernen Königin', 'Caduta della Regina di Ferro'],
    '{0}. hely': ['Place {0}', 'Platz {0}', '{0}° posto'], 'Utolsóként talpon': ['Last one running', 'Letzter Überlebender', 'Ultimo in gara'], 'Kilövések: {0}': ['Kills: {0}', 'Abschüsse: {0}', 'Eliminati: {0}'], 'Leggyorsabb kör': ['Fastest lap', 'Schnellste Runde', 'Giro più veloce'],
    'Új kocsi a garázsodban': ['New car in your garage', 'Neues Auto in deiner Garage', 'Nuova auto nel tuo garage'],
    'Legyőzted!': ['You beat her!', 'Besiegt!', "L'hai sconfitta!"], 'A tiéd!': ["It's yours!", 'Er gehört dir!', 'È tua!'], 'Felrobbant!': ['Blown up!', 'Gesprengt!', 'Esplosa!'], 'Kiestél': ['Wrecked', 'Raus!', 'Eliminato'], 'Meglógott': ['It got away', 'Entkommen', 'Fuggita'], 'Győzelem': ['Victory', 'Sieg', 'Vittoria'],
    'A Vaskirálynő trónja üres. Az országút mostantól a tiéd.': ["The Iron Queen's throne is empty. The road is yours now.", 'Der Thron der Eisernen Königin ist leer. Die Straße gehört jetzt dir.', 'Il trono della Regina di Ferro è vuoto. Ora la strada è tua.'], 'Teli tankkal gurulsz haza.': ['You roll home with a full tank.', 'Du rollst mit vollem Tank nach Hause.', 'Torni a casa con il pieno.'],
    'Az üzemanyag odalett, de a királynőé is.': ['The fuel is gone, but so is hers.', 'Der Treibstoff ist weg, aber ihrer auch.', 'Il carburante è perso, ma anche il suo.'], 'A Vaskirálynő tovább uralkodik.': ['The Iron Queen reigns on.', 'Die Eiserne Königin herrscht weiter.', 'La Regina di Ferro regna ancora.'], 'A konvoj továbbhajtott a roncsod mellett.': ['The convoy drove on past your wreck.', 'Der Konvoi fuhr an deinem Wrack vorbei.', 'Il convoglio ha tirato dritto accanto al tuo relitto.'], 'A tanker elérte a bázist.': ['The tanker reached the base.', 'Der Tanker hat die Basis erreicht.', "L'autocisterna ha raggiunto la base."],
    'A roncsod a pályán maradt.': ['Your wreck stayed on the track.', 'Dein Wrack blieb auf der Strecke.', 'Il tuo relitto è rimasto in pista.'], 'Senki más nem maradt talpon.': ['Nobody else was left running.', 'Niemand sonst ist übrig geblieben.', 'Nessun altro è rimasto in gara.'], 'Te értél be elsőként.': ['You crossed the line first.', 'Du warst als Erster im Ziel.', 'Hai tagliato il traguardo per primo.'], 'Volt, aki gyorsabb volt nálad.': ['Someone was faster than you.', 'Jemand war schneller als du.', 'Qualcuno è stato più veloce di te.'],
    'Kiesett': ['Out', 'Raus', 'Fuori'], 'Pályán': ['On track', 'Unterwegs', 'In pista'],
    'Új pályarekordod: {0}. ': ['Your new track record: {0}. ', 'Dein neuer Streckenrekord: {0}. ', 'Il tuo nuovo record: {0}. '], 'Összesen: {0}. Egyenleg: {1}.': ['Total: {0}. Balance: {1}.', 'Gesamt: {0}. Kontostand: {1}.', 'Totale: {0}. Saldo: {1}.'],
    ' Megnyílt: {0}.': [' Unlocked: {0}.', ' Freigeschaltet: {0}.', ' Sbloccata: {0}.'], ' A továbbjutáshoz legalább {0}. hely kell.': [' You need place {0} or better to advance.', ' Zum Weiterkommen brauchst du mindestens Platz {0}.', ' Per avanzare devi arrivare almeno {0}°.'], ' Fejleszd a kocsit, és próbáld újra.': [' Upgrade your car and try again.', ' Rüste dein Auto auf und versuch es noch einmal.', " Potenzia l'auto e riprova."],
};

export let lang = 'hu';
export const missing = new Set(); // for the tests
const col = { en: 0, de: 1, it: 2 };
export const known = (hu) => hu in T;
export function L(hu, ...args) {
    let s = hu;
    if (lang !== 'hu') { if (T[hu]) s = T[hu][col[lang]]; else missing.add(hu); }
    return args.length ? s.replace(/\{(\d)\}/g, (_, i) => args[i]) : s;
}
export const num = (n) => n.toLocaleString(LOCALES[lang]);
// First visit: the browser's own language if we speak it, otherwise English.
export const guess = () => (navigator.languages ?? [navigator.language]).map((l) => l.slice(0, 2)).find((l) => LANGS[l]) ?? 'en';

// The texts in index.html are Hungarian; remember them once, before the game adds its own.
const page = [];
export function readPage(root = document.body) {
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) { const n = walk.currentNode, hu = n.data.trim(); if (known(hu)) page.push((s) => (n.data = n.data.replace(n.data.trim(), () => s(hu)))); }
    for (const e of root.querySelectorAll('[aria-label]')) { const hu = e.getAttribute('aria-label'); if (known(hu)) page.push((s) => e.setAttribute('aria-label', s(hu))); }
}
export function setLang(id) {
    lang = LANGS[id] ? id : 'en';
    document.documentElement.lang = lang;
    document.title = L('Halálfutam');
    for (const put of page) put(L);
}
