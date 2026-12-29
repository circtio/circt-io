// Scaled layout studies, kept separate from the two uploadable images.
// The avatar diameter includes its border. Use 26% for a generous overlap.
export function composePreview({ header, avatar, profile }) {
  const [handle, name, bio, url] = profile;
  const card = (label, style) => `
    <section class="${style}">
      <h2>${label}</h2>
      <article>
        <img class="banner" src="${header}" alt="">
        <img class="avatar" src="${avatar}" alt="">
        <div class="body">
          <strong>${name}</strong>
          <span>${handle}</span>
          <p>${bio}</p>
          <a>${new URL(url).hostname}</a>
        </div>
      </article>
    </section>`;

  return `<style>
    * {box-sizing:border-box}
    body {background:#f1f3f7;color:#111624;font:440 15px/1.36 Geist}
    main {margin:0 56px}
    header {display:flex;align-items:center;justify-content:space-between;
      padding:34px 0 30px;border-bottom:1px solid #cbd2df}
    h1 {font:605 30px/1.1 Geist;letter-spacing:-1.15px;margin:0}
    header span {font:540 18px/1 "Geist Mono";color:#1748d9}
    .crops {display:grid;grid-template-columns:600px 360px;gap:48px}
    h2 {margin:25px 0 15px;font:570 14px/1 "Geist Mono";color:#374665}
    article {--bg:white;background:var(--bg);border-radius:14px;overflow:hidden;box-shadow:0 0 0 1px #d9dfe8}
    img {display:block}
    .banner {width:100%;aspect-ratio:3/1;object-fit:cover;object-position:center}
    .mobile .banner {aspect-ratio:5/2}
    .avatar {position:relative;width:26%;margin:-13% 0 0 3%;border:4px solid var(--bg);border-radius:50%}
    .body {padding:14px 18px 20px}
    strong {display:block;font:730 21px/1.2 Geist;letter-spacing:-.6px}
    .body span {color:#526175}
    p {margin:11px 0}
    a {color:#1748d9}
    .mobile article {--bg:#111624;color:#faf9f5;font-size:14px}
    .mobile .body {padding:11px 15px 17px}
    .mobile .body span {color:#bac5d9}
    .mobile a {color:#a8c5ff}
    aside {display:flex;align-items:center;justify-content:space-between;
      margin-top:18px;color:#374665;font:540 13px/1 "Geist Mono"}
    aside img {border-radius:50%}
  </style>
  <main>
    <header><h1>Profile preview</h1><span>${handle}</span></header>
    <div class="crops">
      ${card('Desktop · 600 × 200 · 3:1', 'desktop')}
      <div>
        ${card('Mobile · 360 × 144 · 5:2', 'mobile')}
        <aside>${[56,40,24].map(size => `<img src="${avatar}" width="${size}" alt="">${size} px`).join('')}</aside>
      </div>
    </div>
  </main>`;
}
