// Compact line icons, all in the same 24-unit coordinate system.
const paths = {
  menu:'M3 5h18M3 12h18M3 19h18',
  close:'M5 5l14 14M19 5 5 19',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4 3c-1 .4-1 1-1 2m0 3h.01',
  code:'m7 6-6 6 6 6m10-12 6 6-6 6M14 4l-4 16',
  lang:'M2 5h12m-6 0V2M4 8q2 6 8 8M12 5q-2 9-10 12m11 4 4.5-12 4.5 12m-7.5-4h6',
  share:'M8 9H4v12h16V9h-4M12 14V2m-4 4 4-4 4 4',
  focus:'M9 3H4v5m11-5h5v5m0 8v5h-5M4 16v5h5m7-9a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  camera:'M3 7h4l2-3h6l2 3h4q1 0 1 1v11q0 1-1 1H3q-1 0-1-1V8q0-1 1-1M16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  expand:'M9 3H3v6m12-6h6v6m0 6v6h-6M3 15v6h6',
  contract:'M3 9h6V3m12 6h-6V3m6 12h-6v6M3 15h6v6',
  pointer:'M4 3l6 18 3.2-7.8L21 10Z',
  target:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 1v6m0 10v6M1 12h6m10 0h6m-11 0h.01',
  grab:'M8 12V5a1.7 1.7 0 0 1 3.4 0v6-8a1.7 1.7 0 0 1 3.4 0v8-6a1.7 1.7 0 0 1 3.4 0v7-4a1.7 1.7 0 0 1 3.4 0v7a7 7 0 0 1-7 7H13q-4 0-6-3l-5-7a2 2 0 0 1 3-2l3 3',
  burst:'m12 1 2 7 7-5-4 8 6 2-7 2 3 7-7-5-6 5 2-7-7-2 6-3-4-7 7 5Z',
  plus:'M12 4v16M4 12h16', bolt:'M14 2 4 14h7l-1 8 10-12h-7Z',
  pause:'M8 5v14m8-14v14', play:'M7 4v16l13-8Z',step:'M4 5v14l10-7ZM19 5v14',
  restart:'M3 4v6h6M3 10a9 9 0 1 1 1 7',undo:'M8 4 3 9l5 5M3 9h12a6 6 0 1 1 0 12h-4',
  dock:'M3 4h18v16H3zM15 4v16',down:'m6 9 6 6 6-6',
  sliders:'M3 6h3m4 0h11M3 12h11m4 0h3M3 18h4m4 0h10M6 4h4v4H6zm8 6h4v4h-4zm-7 6h4v4H7z',
  activity:'M2 12h5l3-9 4 18 3-9h5',
  settings:'M3 7h18M3 17h18M8 4v6m8 4v6',
  pin:'m15 3 6 6-4 1-4 5-1 5-8-8 5-1 5-4ZM8 16l-6 6',
  download:'M12 2v13M7 10l5 5 5-5M3 15v5h18v-5',
  cube:'M12 2 3 7v10l9 5 9-5V7ZM3 7l9 5 9-5M12 12v10',
};
export function icon(el, name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 24 24');
  svg.setAttribute('aria-hidden','true');
  svg.classList.add('icon',name);
  const path = document.createElementNS(svg.namespaceURI,'path');
  path.setAttribute('d', paths[name]);
  svg.append(path);
  el.querySelector('svg.icon')?.remove();
  el.prepend(svg);
}
