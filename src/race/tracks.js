// Death race track definitions. World units are metres, y up.
//
//   main      control points of the closed main loop; the start line is at the first one
//   branches  alternative routes: from main[a] to main[b] through pts
//   water     bands (centre line + width); the main road crosses them on bridges,
//             branches have to jump them
//   ramps     on 'main' or a branch (index), at = fraction of that path, lat = sideways offset
//   clutter   rows of loose things to shove around: { path, at, kind, n, lat }
//   items     rows of pick-ups across the road: { path, at, n }

export const TRACKS = [
    {
        id: 'docks', name: 'Dokkváros', blurb: 'Konténerek, sikátorok és egy medence, amit át lehet ugratni.',
        theme: 'docks', light: 'night', width: 16, seed: 11,
        main: [[0, -100], [90, -100], [160, -85], [188, -35], [150, 12], [95, 15], [68, 52], [100, 92], [160, 105], [178, 150], [110, 178], [20, 165], [-60, 170], [-130, 142], [-142, 80], [-92, 38], [-95, -12], [-150, -45], [-135, -90], [-70, -100]],
        branches: [
            { name: 'Medenceugrás', a: 3, b: 8, pts: [[208, 5], [212, 45], [198, 85]], width: 9, kind: 'dirt' },
            { name: 'Sikátor', a: 12, b: 15, pts: [[-52, 122], [-62, 76]], width: 9, kind: 'asphalt' },
        ],
        water: [{ pts: [[186, 42], [260, 40]], width: 13 }],
        ramps: [
            { path: 0, at: 0.35, len: 8, h: 1.7, w: 7 },
            { path: 'main', at: 0.555, len: 7, h: 1.3, w: 6, lat: -4 },
        ],
        clutter: [
            { path: 'main', at: 0.578, kind: 'crate', n: 4, lat: -4 },
            { path: 'main', at: 0.09, kind: 'cone', n: 5, lat: 5 },
            { path: 'main', at: 0.27, kind: 'barrel', n: 3, lat: 6 },
            { path: 'main', at: 0.44, kind: 'tyres', n: 4, lat: -5 },
            { path: 'main', at: 0.7, kind: 'barrel', n: 3, lat: -6 },
            { path: 'main', at: 0.86, kind: 'crate', n: 5, lat: 4 },
            { path: 1, at: 0.35, kind: 'crate', n: 5, lat: 0 },
            { path: 1, at: 0.62, kind: 'barrel', n: 2, lat: 2.5 },
            { path: 1, at: 0.75, kind: 'tyres', n: 3, lat: -2 },
        ],
        items: [
            { path: 'main', at: 0.06, n: 3 }, { path: 'main', at: 0.25, n: 2 }, { path: 'main', at: 0.4, n: 3 },
            { path: 'main', at: 0.66, n: 2 }, { path: 'main', at: 0.8, n: 3 }, { path: 'main', at: 0.93, n: 2 },
            { path: 0, at: 0.8, n: 2 }, { path: 1, at: 0.5, n: 2 },
        ],
    },
    {
        id: 'canyon', name: 'Vörös kanyon', blurb: 'Hosszú egyenesek, sziklafalak, és egy folyó, ami nem bocsát meg.',
        theme: 'canyon', light: 'sunset', width: 17, seed: 23,
        main: [[0, 0], [80, 0], [150, 20], [200, 70], [270, 80], [312, 30], [292, -40], [225, -68], [178, -122], [202, -182], [140, -218], [60, -195], [28, -135], [-30, -112], [-90, -150], [-152, -120], [-162, -50], [-120, 0], [-60, 5]],
        branches: [
            { name: 'Folyóugrás', a: 7, b: 12, pts: [[165, -72], [105, -92], [65, -112]], width: 10, kind: 'dirt' },
            { name: 'Déli hasadék', a: 2, b: 5, pts: [[208, 14], [262, 2]], width: 10, kind: 'dirt' },
            { name: 'Rókalyuk', a: 13, b: 17, pts: [[-62, -72], [-92, -36]], width: 8, kind: 'dirt' },
        ],
        water: [{ pts: [[125, 150], [112, 60], [106, 0], [112, -60], [104, -95], [100, -150], [100, -205], [90, -300]], width: 14 }],
        ramps: [
            { path: 0, at: 0.47, len: 9, h: 1.8, w: 8 },
            { path: 'main', at: 0.36, len: 7, h: 1.3, w: 7, lat: 4 },
            { path: 2, at: 0.35, len: 6, h: 1.1, w: 6 },
        ],
        clutter: [
            { path: 'main', at: 0.383, kind: 'tyres', n: 5, lat: 4 },
            { path: 'main', at: 0.13, kind: 'barrel', n: 3, lat: -6 },
            { path: 'main', at: 0.25, kind: 'crate', n: 4, lat: 5 },
            { path: 'main', at: 0.5, kind: 'barrel', n: 3, lat: 6 },
            { path: 'main', at: 0.71, kind: 'tyres', n: 4, lat: -5 },
            { path: 'main', at: 0.88, kind: 'crate', n: 4, lat: -5 },
            { path: 1, at: 0.5, kind: 'crate', n: 4, lat: 1 },
            { path: 2, at: 0.52, kind: 'barrel', n: 3, lat: 0 },
        ],
        items: [
            { path: 'main', at: 0.05, n: 3 }, { path: 'main', at: 0.2, n: 3 }, { path: 'main', at: 0.33, n: 2 },
            { path: 'main', at: 0.46, n: 3 }, { path: 'main', at: 0.62, n: 3 }, { path: 'main', at: 0.8, n: 3 }, { path: 'main', at: 0.94, n: 2 },
            { path: 0, at: 0.8, n: 2 }, { path: 1, at: 0.35, n: 2 }, { path: 2, at: 0.75, n: 2 },
        ],
    },
];
