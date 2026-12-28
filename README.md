# Archive Library

Persönliche Kleidungsbibliothek für Y2K, Baggy, China-Streetwear und bezahlbare Archive-Looks. Läuft auf Handy und Desktop und lässt sich als App installieren.

- **Bibliothek:** rund 11.800 Teile aus 88 Shops, sortierbar nach deinem Geschmack, filterbar nach Kategorie, Stil, Größe, Preis, Farbe und Shop
- **Teilseite:** Bilder, Preis, Größen live beim Shop geprüft, Link zum Original, günstigere Alternativen, Gebraucht-Suche
- **Für dich:** lernt aus Stilen, Bewertungen, Gemerktem, Fits und Schrank; dazu fertige Suchen für Vinted, Kleinanzeigen, Sellpy und eBay
- **Funde:** Teile von dort mit Link und Screenshot speichern und in Fits benutzen; auf Android auch über „Teilen“
- **Fits:** Teile frei anordnen, Hintergrund wird automatisch entfernt, Vorschläge in deiner Größe und deinem Budget, Export als Bild
- **Schrank:** eigene Kleidung mit Foto eintragen, auch mehrere auf einmal; der Hintergrund wird direkt auf dem Gerät entfernt
- **Lohnt sich das?** zeigt pro Teil, was im Schrank dazu passt, wie viele Fits dazukommen und was du schon ähnlich hast
- **Mega Baggy:** eigener Filter für Hosen, die deutlich weiter sind als normale Baggys, nach Maßtabelle (Saum ab 66 cm rundherum oder Oberschenkel ab 76 cm in Größe M) oder nach Angabe des Shops
- **Gebraucht-Suche mit Muster:** Links zu Vinted, Kleinanzeigen und Co. suchen nach Muster, Schnitt und Art des Teils (z. B. „camo baggy cargo pants“)
- **Vinted-Likes:** kopierte Favoritenseite einfügen, dann sortiert die App die Likes danach, was am besten zum Schrank passt (ohne Login)
- **Taobao-Helfer:** gibt ein Bild an die Taobao-Bildsuche weiter, sucht auf Chinesisch, rechnet den Endpreis mit Versand, Zoll und Steuer und öffnet Links beim Agenten
- **Maße statt Größen:** vergleicht Maßtabellen der Shops in cm mit deiner Lieblingshose und deinem Lieblingsoberteil
- **Ein Profil auf allen Geräten:** Abgleich über verschlüsselte, geheime Gists im eigenen GitHub-Konto, einrichten unter „Ich“
- **Szene-Guide:** Stilrichtungen, Spartipps, Second Hand in Berlin

## Online stellen

1. Branch nach `main` mergen
2. Settings → Pages → Source: **GitHub Actions**
3. Actions → „Katalog und Deploy“ → Run workflow

Danach aktualisiert sich der Katalog jeden Morgen von selbst.

## Lokal

```sh
npm install
npm run dev        # App starten
npm run catalog    # Katalog neu holen, ca. 20 Sekunden
npm test           # Größen- und Kategorieerkennung prüfen
```

Hinter einem Proxy: `NODE_USE_ENV_PROXY=1 npm run catalog`

## Neuer Shop

Eine Zeile in `scripts/shops.mjs`. Voraussetzung: Der Shop läuft auf Shopify und `https://SHOP/products.json` ist öffentlich.

## Gut zu wissen

- Schrank, Fits, Größen und Gemerktes liegen im Browser und, wenn eingerichtet, verschlüsselt in deinen Gists. Der Schlüssel liegt nur auf verbundenen Geräten.
- Preise werden in Euro umgerechnet, wenn der Shop keine Euro-Preise liefert. Verbindlich ist der Preis im Shop.
- Größen sind vereinheitlicht (z. B. UK-Kleidergrößen zu S/M/L) und bei Schuhen teils gerundet. Im Zweifel gilt die Maßtabelle des Shops.
- Freistellen im Schrank: U²-Net-P (`public/models`, Apache 2.0, github.com/xuebinqin/U-2-Net) mit ONNX Runtime Web (MIT). Fotos verlassen das Gerät nicht.
- Produktbilder und Namen gehören den Shops und werden von dort geladen.
