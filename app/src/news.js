// "What's new": shown once after an update, in the app's own pop-up. Only the version being started needs an entry.
export const NEWS = {
  "1.7.6": {
    cs: ["Žebříček s kámoši je přehlednější: nahoře jen Dnes, Týden, Sezóna a Celkem, rekordy (nejlepší hra, den, tokeny, level) vybereš v jednom menu vedle a nad seznamem vidíš, podle čeho se řadí."],
    en: ["The friends leaderboard is easier to read: only Today, Week, Season and Total on top, records (best game, day, tokens, level) in one picker next to them, and a header shows what the list is sorted by."],
  },
  "1.7.5": {
    cs: [
      "Moderátoři na Twitchi: !chest +1/-1, !drop, !undrop, !save, !spot, !note, !tip open/close/reset a !modlock. Kdo smí, nastavíš u Twitche, každá akce má v logu tlačítko Vrátit.",
      "Profil: avatar s iniciálami a barvou, vitrína 3 rekordů, graf, jak rostl rekord, Moje cesta a postup k dalším achievementům.",
      "Kámoši: sezónní žebříček, síň slávy skupiny, porovnání se mnou v profilu kámoše a označení neaktivních členů.",
      "Centrum upozornění (zvoneček), tiché hodiny, proklikávací mini okno, úsporný režim při hraní a kontrola kláves.",
      "Přesun na nový počítač jedním souborem, nové sezóny se stahují z GitHubu, výzvy v OBS overlayi (&chal=1) a na Discordu, všechny novinky v Nastavení → O aplikaci.",
    ],
    en: [
      "Twitch moderators: !chest +1/-1, !drop, !undrop, !save, !spot, !note, !tip open/close/reset and !modlock. Pick who may at Twitch; every action has an Undo button in the log.",
      "Profile: avatar with initials and colour, a showcase of 3 records, a chart of how a record grew, My journey and progress to the next achievements.",
      "Friends: season leaderboard, the group's hall of fame, compare with me in a friend's profile and inactive members marked.",
      "Notification center (bell), quiet hours, click-through mini window, low-resource mode while playing and a hotkey check.",
      "Move to a new PC with one file, new seasons come from GitHub, challenges in the OBS overlay (&chal=1) and on Discord, the full changelog in Settings → About.",
    ],
  },
  "1.7.1": {
    cs: ["Profil kámoše v žebříčku teď vypadá jako tvoje záložka Profil: čísla, rekordy, všechny poklady a odznaky."],
    en: ["A friend's profile in the leaderboard now looks like your own Profile tab: numbers, records, all treasures and badges."],
  },
  "1.7.0": {
    cs: [
      "Profil: nová záložka s tvými rekordy, poklady, odznaky, drop spoty a srovnáním sezón.",
      "Přehled si poskládáš sám (✎ Upravit), je tu kompaktní režim, večerní session, postřehy a odhad dalšího milníku.",
      "Historie: rekordy u her, výběr víc her najednou (spojit, smazat, tag, sezóna) a tlačítko Zpět po uložení nebo smazání.",
      "Kámoši: týdenní výzvy, duely, vítěz týdne, kdo zrovna hraje a profil kámoše po kliknutí na jméno.",
      "Když zavřeš Fortnite, appka uloží rozehranou hru a ukáže shrnutí večera. Wrapped teď i za týden nebo sezónu, import her z CSV a režim streamu.",
    ],
    en: [
      "Profile: a new tab with your records, treasures, badges, drop spots and the season comparison.",
      "Arrange the Overview yourself (✎ Edit); there is a compact mode, the evening session, insights and the next milestone estimate.",
      "History: record marks, pick several games at once (merge, delete, tag, season) and Undo after saving or deleting.",
      "Friends: weekly challenges, duels, winner of the week, who is playing now and a friend's profile when you click a name.",
      "When you close Fortnite, the app saves the running game and shows your evening. Wrapped for a week or a season, CSV import and stream mode.",
    ],
  },
  "1.6.5": {
    cs: [
      "Nové Nastavení: vlastní stránka jako ve Windows 11, s vyhledáváním a sekcemi vlevo. Otevřeš ho tlačítkem Nastavení v levém panelu.",
      "Motivy vybíráš podle náhledu a všechno se přepíná přepínači.",
      "Nahlásit chybu: v Nastavení → Obecné připraví soubor s logem a verzí (bez tvých odkazů a přihlášení) a otevře GitHub.",
      "Okna o aktualizaci a tohle okno „Co je nového\" teď vypadají jako zbytek aplikace.",
    ],
    en: [
      "New Settings: its own page like Windows 11, with search and sections on the left. Open it with the Settings button in the left panel.",
      "Themes are picked by their preview and everything switches with toggles.",
      "Report a bug: Settings → General prepares a file with the log and version (without your links or sign-ins) and opens GitHub.",
      "The update windows and this \"What's new\" window now look like the rest of the app.",
    ],
  },
};

// Settings → About → Changelog: older versions in short (NEWS above has the full notes of the newer ones)
export const HISTORY = {
  "1.6.4": { cs: ["Klávesa Game Tag ze Stream Deck pluginu přepíná tag v appce, funguje nová klávesa Remove Chest."], en: ["The plugin's Game Tag key switches the app's tag; the new Remove Chest key works."] },
  "1.6.3": { cs: ["Stránka statistik je na širokých monitorech uprostřed."], en: ["The stats page sits in the middle on wide screens."] },
  "1.6.2": { cs: ["Tlačítko ⚙ u her v Historii (tag a sezóna), opravy vzhledu stránky z pluginu a zvuků z kláves."], en: ["⚙ button on games in History (tag and season), fixes for the plugin's stats page look and hotkey sounds."] },
  "1.6.1": { cs: ["Pod kapotou stejný sdílený kód jako Stream Deck plugin 1.6.1."], en: ["Under the hood: the same shared code as the Stream Deck plugin 1.6.1."] },
  "1.6.0": { cs: ["Žebříček s kámoši: skupiny s kódem, dnes, týden, celkem, rekordy a level. Jen když se přidáš."], en: ["Friends leaderboard: groups with a code, today, week, total, records and level. Opt-in only."] },
  "1.5.0": { cs: ["Spolupráce se Stream Deck pluginem, appka se ukáže se spuštěním Fortnite, export do Excelu, průvodce nastavením."], en: ["Works together with the Stream Deck plugin, shows up when Fortnite starts, Excel export, setup guide."] },
  "1.4.2": { cs: ["Nové zvuky pokladů (i v OBS overlayi)."], en: ["New treasure sounds (also in the OBS overlay)."] },
  "1.4.1": { cs: ["Čistší menu bez emoji ikon."], en: ["Cleaner menus without emoji icons."] },
  "1.4.0": { cs: ["Nový vzhled ve stylu Windows 11 (motiv Mica), velký počítadlo vlevo, menu záložek vlevo."], en: ["New Windows 11 style look (Mica theme), a big counter on the left, tabs as a menu on the left."] },
  "1.3.1": { cs: ["Profily jsou teď tagy: všechno se počítá dohromady, hra jen nese tag."], en: ["Profiles became tags: everything counts together, a game just carries its tag."] },
  "1.3.0": { cs: ["Mini okno podle tebe (co ukazuje, průhlednost), predikce tokenu, nejlepší hodina."], en: ["Mini window your way (what it shows, transparency), token prediction, best hour."] },
  "1.2.3": { cs: ["Okno s aktualizací hned po startu."], en: ["The update pop-up shows right after start."] },
  "1.2.2": { cs: ["Okno s aktualizací, záloha dat před každou aktualizací."], en: ["Update pop-up, a data backup before every update."] },
  "1.2.1": { cs: ["Upozornění na token říká MAX WIN."], en: ["The token notification says MAX WIN."] },
  "1.2.0": { cs: ["Poznámky ke hrám, srovnání sezón, časovač hry, motivy a barvy, vlastní zvuky, souhrn na Discord."], en: ["Game notes, season comparison, game timer, themes and colours, custom sounds, Discord summary."] },
  "1.1.0": { cs: ["První verze desktopové aplikace se vším ze Stream Deck pluginu, mini oknem, trayí a zálohami."], en: ["First desktop app release with everything from the Stream Deck plugin, mini window, tray and backups."] },
};
