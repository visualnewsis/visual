(() => {
  const list = document.getElementById('latest-articles');
  const template = document.getElementById('latest-card');
  const landingUrl = new URL('../index.html', document.baseURI);

  const text = (card, selector) => card.querySelector(selector)?.textContent.trim() || '';

  async function showLatestStories() {
    const response = await fetch(landingUrl);
    if (!response.ok) return;
    const landing = new DOMParser().parseFromString(await response.text(), 'text/html');
    const cards = [...landing.querySelectorAll('#vn-hub-archive a.archive-card')];
    const items = [];

    for (const card of cards) {
      const image = card.querySelector('img[src]');
      const href = card.getAttribute('href');
      const heading = card.querySelector('h3');
      if (!image || !href || !heading) continue;
      heading.querySelectorAll('br').forEach(br => br.replaceWith(' '));
      const title = heading.textContent.replace(/\s+/g, ' ').trim();
      if (!title) continue;

      const articleUrl = new URL(href, response.url);
      const imageUrl = new URL(image.getAttribute('src'), response.url);
      if (articleUrl.origin !== landingUrl.origin || !['http:', 'https:'].includes(imageUrl.protocol)) continue;

      const item = template.content.firstElementChild.cloneNode(true);
      const imageLink = item.querySelector('figure a');
      const titleLink = item.querySelector('.tit a');
      const thumbnail = item.querySelector('img');
      imageLink.href = titleLink.href = articleUrl.href;
      thumbnail.src = imageUrl.href;
      thumbnail.alt = image.alt;
      titleLink.textContent = title;
      item.querySelector('.label').textContent = text(card, 'small span:first-child');
      item.querySelector('.txt').textContent = text(card, 'p');
      item.querySelector('.info').textContent = text(card, '.vn-story-number');
      items.push(item);
      if (items.length === 6) break;
    }
    list.replaceChildren(...items);
  }

  showLatestStories().catch(() => {
    // The link to the landing page stays available if its story list cannot be loaded.
  });
})();
