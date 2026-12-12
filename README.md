# उधारो · udhaaro

![Udhaaro home screen: total owed, search, one customer owing रु ३००](docs/screenshot.png)

**For the kirana shopkeeper who keeps a paper khata for each customer.** Two verbs, उधारो and भुक्तानी. The balance is right after every save, and with one tap you send a statement picture that carries your own eSewa/Khalti/Fonepay QR.

पसलको उधारो खाता। बाँकी रकम र आफ्नै QR सहितको हिसाब एकै थिचाइमा पठाउनुहोस्।

## The daily loop

1. Open the app. Customers are listed by who came most recently. Type to search in Roman or Devanagari: `ram` finds राम and `laxmi` finds लक्ष्मी.
2. Tap the customer, then tap **उधारो** (took goods) or **भुक्तानी** (paid money).
3. Enter the amount on the big keypad (it has a `00` key). The screen shows the new balance as you type. Tap चामल, दाल, तेल… or नगद/eSewa to add a note, or type one. Switch to **हिजोको** for something you forgot to write yesterday.
4. Tap **खातामा चढाउनुहोस्**. The new balance shows right away. If you made a mistake, **काट्नुहोस्** on the toast strikes the line out. Nothing is ever erased: struck and corrected lines stay in the book with a line through them.
5. When it's time to collect, tap **हिसाब पठाउनुहोस्**. This makes a statement picture with Bikram Sambat dates, the lines since the account was last settled, **बाँकी रु ४,३५०** and your own QR photo. Send it on Viber, or send it as text.

| Customer | Keypad | Statement | Sharing |
|---|---|---|---|
| ![customer](docs/customer.png) | ![keypad](docs/keypad.png) | ![statement](docs/statement.png) | ![share](docs/share.png) |

The home screen also says who **hasn't paid in N days** (7/15/30/60, your choice). That list shows how much is stuck in total. Each row has a **सम्झाउनुहोस्** button that sends that customer their statement. If the phone can't share it directly, the row offers a Viber link, a WhatsApp link and Copy instead. Rows reminded today are marked, so you can work through the list in a couple of minutes.

| Not paid in 30 days | Reminder | Picking the QR by hand |
|---|---|---|
| ![overdue](docs/overdue.png) | ![remind](docs/remind.png) | ![crop](docs/crop.png) |

When you upload a photo of your QR standee or a full wallet screenshot, the phone crops it to just the QR, so it stays scannable after Viber compresses it. Phones without a QR detector show a square for you to drag over the QR instead. Settings holds your shop name, your QR photo, नेपाली/English, large text and backup.

The QR in these screenshots is a labelled sample made by the test script. It is not a real wallet.

## Install it on your phone

Open the site in Chrome on Android, tap **⋮** and choose **Add to Home screen** (or **Install app**). After the first open it works with no internet.
On iPhone, open it in Safari, tap **Share** and choose **Add to Home Screen**.

## How it works

- Vite + Preact PWA. A Workbox service worker precaches everything, Devanagari font included, so the app opens offline.
- Data lives in IndexedDB (`idb`). If the browser refuses storage, the app falls back to memory and shows a warning.
- Money is stored as whole paisa. Undo and edit never delete anything: the old row gets `voidedAt` and is shown struck through.
- Dates are Bikram Sambat via `nepali-date-converter@3.4.2`, tested against fixed BS⇄AD pairs in both directions.
- The statement is drawn on a canvas and shared with `navigator.share({files})`. If that is blocked it falls back to text share, then to Copy. The text always stays visible on screen.

## Privacy

Everything stays on your phone: customers, amounts, photos and your QR. There is no account, no server, no analytics. Your QR photo is stored as a picture. The phone's built-in detector finds where the QR sits in the photo so the app can crop to it. The app uses only that position, ignores what the QR says, and never sends it anywhere. Backups are files or text codes that you make and keep yourself.

## What it deliberately doesn't do

No inventory, no GST, no reports, no interest. It's a credit book with two verbs.

## Develop

```sh
npm ci
npm test            # vitest: paisa arithmetic, BS dates, search, statement snapshots, i18n, backup
npm run build
npm run preview &   # http://localhost:4181
npm run smoke       # puppeteer-core + /usr/bin/google-chrome at 390×844, incl. offline reload
```

MIT licensed.
