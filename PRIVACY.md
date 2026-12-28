# Privacy

This covers the website [emoj.fyi](https://emoj.fyi), a hobby project run by Lee Hanken
([macsplit](https://github.com/macsplit) on GitHub). Last updated 28 December 2026.

**In short:** no cookies, no accounts, no ads, no analytics. Nothing about you is sold or used to track you.

## What is handled, and why

- **Your IP address and the address of the page you open.** These are needed to send you the page. The page address
  includes the scene and anything written in its speech bubbles.
- **Your IP address again, for the rate limit.** When you ask for a new PNG, the server remembers your address in
  memory so that nobody can overload it. It is forgotten within about two minutes and never written to disk.
- **Recent pictures.** The latest 200 or so PNGs, with their text, are kept in memory to save redrawing them. They are not
  linked to whoever asked for them, and are gone when the server restarts.

The app keeps no log of visits. If the law where you live asks for a legal basis, it is legitimate interest: running the
site and keeping it from being abused.

If another website embeds one of the pictures, your browser asks this site for it, and all of the above applies in the
same way.

## Who else is involved

- **[Cloudflare](https://www.cloudflare.com/privacypolicy/)** carries all traffic to and from the site and protects it
  from attack, so it processes your IP address and the pages you ask for, possibly outside your country. If a
  connection fails, your browser may report that to Cloudflare. It could also set a security cookie if it needs to
  check that a visitor is not a bot.
- **[GitHub](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement)** hosts the source
  code and problem reports, if you follow those links.

The site runs on a rented virtual server. The hosting company supplies the machine and plays no part in running the site.

## Links are not private

Whatever you write in a bubble is part of the link. Anyone with the link can read it, it stays in your browser history, and
chat apps fetch it to make previews. Please don't put personal details or secrets in one.

## Questions and requests

Depending on where you live, you may have the right to ask what is held about you, to have it corrected or deleted, or to
object. In practice there is almost nothing to find. You can
[open an issue](https://github.com/macsplit/emoj.fyi/issues/new), but issues are public, so leave out anything personal.
You can also complain to your data protection authority, which in the UK is the [ICO](https://ico.org.uk/).
