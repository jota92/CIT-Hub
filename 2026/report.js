(() => {
  const data = window.CITHubSurveyResults;
  if (!data) return;

  const percent = (count, total) => Math.round(count / total * 100);
  const setText = (selector, value) => {
    const element = document.querySelector(selector);
    if (element) element.textContent = value;
  };

  setText('#respondents', data.submittedResponses.toLocaleString('ja-JP'));
  setText('#report-snapshot', `${data.snapshotAt}時点 / 回答${data.submittedResponses}件`);

  const groups = Object.fromEntries(data.detailGroups.map(group => [group.key, group]));
  const sum = (key, labels) => groups[key].items.filter(item => labels.includes(item.label)).reduce((total, item) => total + item.count, 0);
  const results = {
    daily: [sum('frequency', ['ほぼ毎日', '週に数回(3-5回程度)']), groups.frequency.total],
    helpful: [sum('helpfulness', ['とても役に立った', '役に立った']), groups.helpfulness.total],
    easy: [sum('usability', ['とても分かりやすかった', 'やや分かりやすかった']), groups.usability.total],
    issues: [sum('issues', ['まれにあった', 'ときどきあった', '頻繁にあった']), groups.issues.total],
    continue: [sum('continueUse', ['とてもそう思う', 'ややそう思う']), groups.continueUse.total]
  };
  for (const [key, [count, total]] of Object.entries(results)) {
    setText(`[data-result="${key}"]`, `${count}件（${percent(count, total)}%）`);
  }

  for (const container of document.querySelectorAll('[data-chart]')) {
    const group = data.detailGroups.find(item => item.key === container.dataset.chart);
    if (!group) continue;
    const items = group.from ? data[group.from].items : group.items;
    const note = document.createElement('p');
    note.className = 'chart-note';
    note.textContent = `有効回答 ${group.total}件${group.multiple ? ' / 複数選択' : ''}${group.note ? `。${group.note}` : ''}`;
    container.append(note);

    if (container.dataset.display === 'table') {
      const table = document.createElement('table');
      table.className = 'result-table';
      const caption = document.createElement('caption');
      caption.textContent = `${group.title}の集計`;
      const thead = document.createElement('thead');
      thead.innerHTML = '<tr><th scope="col">回答</th><th scope="col">件数</th><th scope="col">割合</th></tr>';
      const tbody = document.createElement('tbody');
      for (const item of [...items].sort((a, b) => b.count - a.count)) {
        const row = document.createElement('tr');
        for (const value of [item.label, `${item.count}件`, `${percent(item.count, group.total)}%`]) {
          const cell = document.createElement('td');
          cell.textContent = value;
          row.append(cell);
        }
        tbody.append(row);
      }
      table.append(caption, thead, tbody);
      container.append(table);
      continue;
    }

    const list = document.createElement('ol');
    list.className = 'result-bars';
    for (const item of items) {
      const row = document.createElement('li');
      const head = document.createElement('div');
      head.className = 'result-bar-head';
      const label = document.createElement('span');
      label.textContent = item.label;
      const count = document.createElement('strong');
      count.textContent = `${item.count}件 / ${percent(item.count, group.total)}%`;
      const track = document.createElement('div');
      track.className = 'result-bar-track';
      track.setAttribute('aria-hidden', 'true');
      const fill = document.createElement('div');
      fill.className = 'result-bar-fill';
      fill.style.width = `${Math.min(100, percent(item.count, group.total))}%`;
      head.append(label, count);
      track.append(fill);
      row.append(head, track);
      list.append(row);
    }
    container.append(list);
  }
})();
