const paths:Record<string,string>={
 overview:'M3 3h7v9H3zM14 3h7v5h-7zM3 16h7v5H3zM14 12h7v9h-7z',
 movements:'M3 7h17m-5-5 5 5-5 5M21 17H4l5-5m-5 5 5 5',
 accounts:'M5 5h14a2 2 0 0 1 2 2v12H5a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3h11M21 10h-6a2 2 0 0 0 0 5h6M16 12.5h.1',
 plan:'M21 12a9 9 0 1 1-9-9M17 12a5 5 0 1 1-5-5M12 12l9-9m-4 0v4h4',
 settings:'M10 2h4l.6 2.5 2 .9 2.4-1.2 2.5 3.5-1.7 2 .3 2.3 1.8 1.7-1.7 4-2.6-.2-1.7 1.4-.4 2.7h-5L10 19l-2-1.1-2.6.6-2.6-3.7 1.6-2.1-.2-2.3L2 8.9l1.8-4 2.7.3 2-1zM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',
 food:'M3 9h18l-2 11H5zM6 9l4-6m8 6-4-6M9 13v3m6-3v3',
 housing:'M3 10l9-8 9 8v11h-6v-7H9v7H3z',
 bills:'M13 2 4 14h7l-1 8 10-13h-8z',
 shopping:'M4 8h16l1 13H3zM8 10V7a4 4 0 0 1 8 0v3',
 health:'M8 3h8v5h5v8h-5v5H8v-5H3V8h5z',
 leisure:'M5 6h14a2 2 0 0 1 2 2v11H3V8a2 2 0 0 1 2-2zM3 11h18M6 6l3 5m3-5 3 5m2-5 3 5',
 transport:'M3 17v-6l3-6h12l3 6v6H3zM3 11h18M7 14h1m8 0h1M5 17v3m14-3v3',
 education:'M2 8l10-5 10 5-10 5zM6 11v6l6 3 6-3v-6',
 salary:'M3 7h18v13H3zM8 7V4h8v3M3 12l9 2 9-2M12 13v3',
 other:'M4 12h.5m7.5 0h.5m7.5 0h.5',
 eye:'M2 12Q12-3 22 12 12 27 2 12zM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 blind:'M3 3l18 18M9 5q8-2 13 7l-3 4M5 8l-3 4q6 9 14 6',
 down:'M18 6 6 18M6 7v11h11',up:'M6 18 18 6M7 6h11v11',right:'M5 12h14m-6-6 6 6-6 6',
 calendar:'M3 5h18v16H3zM7 3v4m10-4v4M3 10h18',
 left:'M14 6l-6 6 6 6',next:'M10 6l6 6-6 6',plus:'M5 12h14M12 5v14'
};
export const icon=(key:string,size=20)=>`<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${key==='other'?3:1.85}" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[key]??paths.salary}"/></svg>`;
