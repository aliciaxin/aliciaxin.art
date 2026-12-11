# aliciaxin.art: owner's guide

Your site is a plain static website: no build step, no server, no database. Everything you see on it comes from three small files in `content/`, plus the images in `media/` and the PDFs in `downloads/`. You edit those through a friendly editor (Pages CMS), and the site updates by itself a minute later.

> **Shop-first version.** The site now shows only the shop and About. The gallery and process views were removed; the full design is saved at commit `dbd266a` (and in the project's saved zip). `content/artworks.json` and `media/art/` are kept so it's easy to bring the gallery back.

## How it fits together

| What | Where it lives |
| --- | --- |
| Paintings, process images, process stories | `content/artworks.json`, images in `media/art/` and `media/process/` |
| Shop products | `content/products.json`, PDFs in `downloads/`, preview pages in `media/products/` |
| Name, tagline, About text, Instagram, email, payment link | `content/site.json` |
| The editor's setup | `.pages.yml` |
| The look: colours, fonts, spacing, layout, pop-up | `design.css` (one file, every line explained; editable in Pages CMS as **My design**) |
| How the pages work | `index.html`, `assets/site.css`, `assets/site.js` (you never need to touch these) |

## One-time setup (about 20 minutes)

1. **Make a GitHub account** at github.com if you don't have one, and create a new repository called `aliciaxin.art`. Upload every file from this folder into it (drag the folder onto the "uploading an existing file" link). Include the hidden files `.pages.yml` and `.nojekyll`.
2. **Turn on hosting.** In the repository, go to Settings, then Pages. Under "Build and deployment", choose "Deploy from a branch", pick `main` and `/ (root)`, and save. In a minute your site is live at `https://<your-username>.github.io/aliciaxin.art/`.
3. **Connect your domain.** Still in Settings, Pages, type `aliciaxin.art` under "Custom domain" and save (the `CNAME` file is already there). Then, at the company you bought the domain from, add these DNS records:
   - Four `A` records for `@` pointing to `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`
   - One `CNAME` record for `www` pointing to `<your-username>.github.io`
   
   When GitHub shows the domain as verified (can take up to a day), tick "Enforce HTTPS".
4. **Open the editor.** Go to app.pagescms.org, sign in with GitHub, and pick the `aliciaxin.art` repository. You'll see four sections in the sidebar: **Paintings**, **Shop**, **About & settings**, and **My design**. It works on your phone too.

## Adding a painting

1. In Pages CMS, open **Paintings** and press **Add an entry**.
2. Fill in the title, upload the painting image (a JPG around 1600 to 2000 pixels on the long side is plenty), and add the year, medium and size.
3. Write one sentence describing the picture under "Describe the image". It helps people using screen readers and helps search engines.
4. Tick **Feature on the front wall** for the three pieces you want people to see first. If more than three are ticked, the first three in the list win.
5. Press **Save**. The site updates within a minute or two.

Drag entries up and down in the list to change the order they appear in the gallery. Tick **Hide from the site** to take a piece down without deleting it.

## Adding process work

Process work is optional for each painting. A painting with no process images simply shows no button.

1. Open the painting in **Paintings**.
2. Under **Process images**, press **Add an entry** for each sketch, study or work-in-progress shot. Upload the image and give it a short caption, such as "Thumbnail sketch" or "First wash".
3. Put them in the order you made them. The finished painting is added at the end automatically.
4. Optionally write a few sentences in **Process story**. It appears beside the images.

On a computer, the "See the process" button appears when someone hovers over the painting. On a phone, a small "See the process" button sits on the corner of each painting that has process work.

## Adding a product to the shop

1. Export your product as a PDF (or a ZIP if it's several files).
2. Make preview images: export or screenshot two to four pages as JPG or PNG. **You don't need to watermark them.** The site stamps "aliciaxin.art · preview" across every preview automatically.
3. In Pages CMS, open **Shop**, press **Add an entry**, and fill in the title, kind, short details (like "12 pages · US Letter"), and a description.
4. Upload the PDF under **The PDF people download**, and the images under **Preview pages**. The first two previews are used for the shop card.
5. Save. To take a product down without deleting it, tick **Hide from the shop**.

Keep PDF files under about 25 MB so they download quickly on phones. The sample PDFs have a faint "sample file" mark so you can't mistake them for finished products. Replace them with your own and then delete the samples.

## Connecting your payment account (pay what you wish)

I recommend a **Stripe Payment Link with "Customer chooses price"**. It costs nothing until someone pays, takes standard card fees only, supports Apple Pay and Google Pay, and lets people type any amount.

1. Make a Stripe account at stripe.com and finish the verification steps (bank account for payouts, ID).
2. In the Stripe Dashboard, go to **Product catalog**, then **Add product**. Name it something like "Support Alicia's art".
3. Under pricing, choose **One-off**, then pick **Customer chooses price** in the pricing model menu. You can add a suggested amount (for example $5) and a minimum (Stripe needs at least about $0.50).
4. Save, then press **Create payment link**. Under "After payment", you can show a thank-you message. Copy the link (it starts with `https://buy.stripe.com/`).
5. In Pages CMS, open **About & settings**, then **Pay what you wish**, paste the link into **Payment link**, and set **Name shown to visitors** to "Stripe". Save.

Prefer something else? Any https link works: a Ko-fi page (`https://ko-fi.com/yourname`, 0% platform fee on one-off tips) or PayPal.me (`https://paypal.me/yourname`). Paste it in the same field and change the provider name.

Until a link is pasted, the pop-up still works. The "Pay what you wish" button just starts the download and says payments aren't switched on yet.

## Instagram

Instagram no longer lets personal sites pull in a feed for free. The old open API was shut down in December 2024, and the replacement needs a Business or Creator account linked to a Facebook Page plus a Meta developer app. So the site is set up the simplest reliable way:

- Paste your profile link and handle into **About & settings**. That shows a "Follow on Instagram" button.
- When you post a piece to Instagram, add it here too (it takes a minute from your phone in Pages CMS). You can paste the post's link into the painting's **Instagram post link** field to show a "View on Instagram" button in its enlarged view.

If you'd later like a live feed anyway, Behold (behold.so) has a free plan that works with a Creator account. It's a small add-on and I can wire it in.

## Changing your About text, tagline or email

Open **About & settings** in Pages CMS, edit, and save.

## Changing the look

Every visual choice (colours, fonts, sizes, spacing, corners, frames, gallery layout and the pay-what-you-wish pop-up) lives in one file: `design.css`. Your paintings, words and products are never in it, so changing the look can't touch them.

- **Try looks first** in the Design Playground, or browse the Style Directions. When you like one, press **Use this look**, then **Copy my design**.
- **Apply it in one step:** in Pages CMS open **My design**, select everything, paste, and press **Save**. (On GitHub instead: open `design.css`, press the pencil, select all, paste, **Commit changes**.) The site updates a minute or two later.
- **Edit by hand** if you like: every line in `design.css` says what it does. Change only what is after the colon and before the semicolon.
- **Go back** by pasting an older design the same way. The original look is "Today's look" in the playground, and is also saved as `design-lab/looks/todays-look.css` in your project files.

## Your files

To swap a placeholder for a real painting, just upload your image in that painting's entry and change the title and details. The placeholder images in `media/` can be deleted once nothing uses them.
