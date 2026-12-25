// Death race track definitions. World units are metres, y up.
//
//   main      control points of the closed main loop; the start line is at the first one
//   branches  alternative routes: from main[a] to main[b] through pts
//   water     bands (centre line + width); the main road crosses them on bridges,
//             branches have to jump them
//   ramps     on 'main' or a branch (index), at = fraction of that path, lat = sideways offset
//   clutter   rows of loose things to shove around: { path, at, kind, n, lat }
//   items     rows of pick-ups across the road: { path, at, n }
//   ships     moored hulls you can drive on: { x, y, a, len, w, props } with props in the
//             ship's own frame [kind, u, v, halfL, halfW, tall, colour]; a 'deck' branch runs
//             over one, and `planks` is the share of it that also covers the water before it
//   ice       slippery patches along a path: { path, at, len, w, lat }; lakes: frozen { x, y, rx, ry }
//   square    streets: the main loop is straight lines with corners of this radius (m)
//             instead of a curve; a branch can have it too
//   craters   bomb craters in the road: { path, at, lat, r }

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
    {
        id: 'junk', name: 'Roncstelep', blurb: 'Szűk kanyarok roncshalmok közt. Itt végzi, aki lassú.',
        theme: 'junk', light: 'sunset', width: 16, seed: 31,
        main: [[0, 0], [70, 0], [125, -25], [165, -75], [225, -82], [258, -30], [225, 25], [165, 45], [148, 95], [185, 140], [160, 190], [90, 190], [45, 145], [15, 95], [-40, 92], [-78, 140], [-135, 142], [-168, 85], [-140, 25], [-70, 0]],
        branches: [
            { name: 'Présgép-sikátor', a: 5, b: 9, pts: [[266, 40], [240, 100]], width: 9, kind: 'dirt' },
            { name: 'Bontóudvar', a: 13, b: 18, pts: [[-30, 58], [-90, 62]], width: 9, kind: 'dirt' },
        ],
        water: [],
        ramps: [{ path: 0, at: 0.42, len: 7, h: 1.4, w: 6 }, { path: 'main', at: 0.035, len: 6, h: 1.1, w: 6, lat: 4 }],
        clutter: [
            { path: 'main', at: 0.075, kind: 'tyres', n: 5, lat: 4 }, { path: 'main', at: 0.2, kind: 'tyres', n: 4, lat: -5 },
            { path: 'main', at: 0.33, kind: 'barrel', n: 3, lat: 6 }, { path: 'main', at: 0.47, kind: 'crate', n: 4, lat: -4 },
            { path: 'main', at: 0.6, kind: 'tyres', n: 5, lat: 4 }, { path: 'main', at: 0.78, kind: 'barrel', n: 4, lat: -5 }, { path: 'main', at: 0.92, kind: 'tyres', n: 4, lat: 5 },
            { path: 0, at: 0.58, kind: 'tyres', n: 4, lat: 0 }, { path: 1, at: 0.4, kind: 'barrel', n: 2, lat: 2.5 }, { path: 1, at: 0.65, kind: 'tyres', n: 3, lat: -2 },
        ],
        items: [
            { path: 'main', at: 0.1, n: 3 }, { path: 'main', at: 0.27, n: 2 }, { path: 'main', at: 0.41, n: 3 }, { path: 'main', at: 0.55, n: 2 },
            { path: 'main', at: 0.7, n: 3 }, { path: 'main', at: 0.86, n: 3 }, { path: 0, at: 0.75, n: 2 }, { path: 1, at: 0.5, n: 2 },
        ],
    },
    {
        id: 'harbour', name: 'Tankerkikötő', blurb: 'Konténerek és tartályok. Aki mer, a tanker fedélzetén vág át, és az orráról ugrik partra.',
        theme: 'harbour', light: 'night', width: 17, seed: 47,
        main: [[0, -120], [80, -120], [150, -110], [190, -65], [180, 0], [120, 32], [108, 85], [160, 130], [150, 185], [80, 200], [10, 180], [-20, 125], [-12, 60], [-55, 20], [-120, 30], [-165, -10], [-155, -75], [-95, -115]],
        branches: [
            { name: 'Tanker', a: 10, b: 15, pts: [[-53.8, 157.2], [-80.3, 137.5], [-107.6, 117.2], [-133.3, 98.1], [-157.4, 80.2], [-172, 54]], width: 10, kind: 'deck', planks: 0.4 },
            { name: 'Konténersor', a: 3, b: 8, pts: [[216, 10], [222, 90], [200, 150]], width: 9, kind: 'asphalt' },
        ],
        water: [{ pts: [[-85.1, 133.9], [-127.7, 102.3]], width: 64 }, { pts: [[-86, 208], [-176, 141]], width: 100 }],
        ships: [{ x: -103.6, y: 120.2, a: -2.503, len: 104, w: 30, props: [
            ['house', -45, 10.4, 6, 3.6, 11, '#d8d4c8'], ['house', -45, -10.4, 6, 3.6, 8, '#d8d4c8'],
            ['tank', -30, 10.6, 3, 3, 2.5, '#8c3b2e'], ['tank', -22, 10.6, 3, 3, 2.5, '#8c3b2e'], ['tank', -14, 10.6, 3, 3, 2.5, '#8c3b2e'],
            ['container', -24, -10.8, 6.1, 2.45, 5.2, '#2f5d7c'], ['container', -8, -10.8, 6.1, 2.45, 2.6, '#a9772b'],
            ['container', 6, 10.8, 6.1, 2.45, 5.2, '#4d6b3c'], ['tank', 10, -10.6, 3, 3, 2.5, '#8c3b2e'], ['tank', 18, -10.6, 3, 3, 2.5, '#8c3b2e'], ['container', 22, 10.8, 6.1, 2.45, 2.6, '#7a3f5c'],
        ] }],
        ramps: [{ path: 0, at: 0.6, len: 9, h: 1.8, w: 9 }, { path: 'main', at: 0.05, len: 7, h: 1.3, w: 6, lat: 4 }],
        clutter: [
            { path: 'main', at: 0.09, kind: 'crate', n: 5, lat: 4 }, { path: 'main', at: 0.22, kind: 'cone', n: 5, lat: -5 }, { path: 'main', at: 0.36, kind: 'barrel', n: 3, lat: 6 },
            { path: 'main', at: 0.52, kind: 'crate', n: 4, lat: -5 }, { path: 'main', at: 0.7, kind: 'barrel', n: 3, lat: 5 }, { path: 'main', at: 0.88, kind: 'tyres', n: 4, lat: -5 },
            { path: 0, at: 0.4, kind: 'barrel', n: 2, lat: 2.8 }, { path: 1, at: 0.35, kind: 'crate', n: 4, lat: 0 }, { path: 1, at: 0.7, kind: 'barrel', n: 2, lat: -2.5 },
        ],
        items: [
            { path: 'main', at: 0.13, n: 3 }, { path: 'main', at: 0.3, n: 2 }, { path: 'main', at: 0.44, n: 3 }, { path: 'main', at: 0.63, n: 3 }, { path: 'main', at: 0.8, n: 3 }, { path: 'main', at: 0.94, n: 2 },
            { path: 0, at: 0.36, n: 2 }, { path: 0, at: 0.48, n: 2 }, { path: 1, at: 0.5, n: 2 },
        ],
    },
    {
        id: 'desert', name: 'Csontsivatag', blurb: 'Gyors, széles ívek homokkő falak közt. Itt számít a végsebesség.',
        theme: 'desert', light: 'day', width: 18, seed: 59,
        main: [[0, 0], [110, 0], [205, 25], [255, 95], [215, 170], [125, 180], [60, 135], [-10, 128], [-65, 175], [-145, 188], [-205, 130], [-190, 50], [-110, 5]],
        branches: [
            { name: 'Keselyűhágó', a: 5, b: 9, pts: [[45, 212], [-40, 232], [-100, 215]], width: 10, kind: 'dirt' },
            { name: 'Dűnekerülő', a: 1, b: 3, pts: [[185, -18], [252, 18]], width: 10, kind: 'dirt' },
        ],
        water: [],
        ramps: [{ path: 0, at: 0.4, len: 9, h: 1.8, w: 8 }, { path: 'main', at: 0.24, len: 7, h: 1.3, w: 7, lat: 4 }, { path: 1, at: 0.45, len: 7, h: 1.3, w: 7 }],
        clutter: [
            { path: 'main', at: 0.06, kind: 'barrel', n: 3, lat: -6 }, { path: 'main', at: 0.3, kind: 'tyres', n: 4, lat: 5 }, { path: 'main', at: 0.45, kind: 'crate', n: 4, lat: -5 },
            { path: 'main', at: 0.66, kind: 'barrel', n: 3, lat: 6 }, { path: 'main', at: 0.87, kind: 'tyres', n: 5, lat: 5 }, { path: 0, at: 0.62, kind: 'crate', n: 3, lat: 1 },
        ],
        items: [
            { path: 'main', at: 0.09, n: 3 }, { path: 'main', at: 0.2, n: 2 }, { path: 'main', at: 0.35, n: 3 }, { path: 'main', at: 0.54, n: 3 }, { path: 'main', at: 0.72, n: 3 }, { path: 'main', at: 0.92, n: 3 },
            { path: 0, at: 0.75, n: 2 }, { path: 1, at: 0.7, n: 2 },
        ],
    },
    {
        id: 'jungle', name: 'Zöld pokol', blurb: 'Kígyózó út a dzsungelben, romok, hidak és egy folyóugrás.',
        theme: 'jungle', light: 'day', width: 16, seed: 71,
        main: [[0, -60], [70, -70], [130, -110], [195, -98], [218, -30], [175, 22], [185, 80], [235, 122], [212, 182], [140, 185], [95, 130], [40, 108], [0, 155], [-65, 172], [-122, 130], [-108, 65], [-150, 20], [-172, -45], [-120, -95], [-55, -72]],
        branches: [
            { name: 'Folyóugrás', a: 9, b: 13, pts: [[70, 192], [0, 206]], width: 10, kind: 'dirt' },
            { name: 'Romváros', a: 2, b: 5, pts: [[165, -72], [168, -28]], width: 9, kind: 'dirt' },
        ],
        water: [{ pts: [[45, 290], [52, 200], [68, 122], [62, 50], [38, 0], [32, -65], [40, -180]], width: 13 }],
        ramps: [{ path: 0, at: 0.35, len: 8, h: 1.7, w: 8 }, { path: 'main', at: 0.27, len: 6, h: 1.1, w: 6, lat: -4 }],
        clutter: [
            { path: 'main', at: 0.12, kind: 'crate', n: 4, lat: 5 }, { path: 'main', at: 0.3, kind: 'crate', n: 4, lat: -4 }, { path: 'main', at: 0.42, kind: 'barrel', n: 3, lat: 5 },
            { path: 'main', at: 0.62, kind: 'crate', n: 4, lat: -5 }, { path: 'main', at: 0.8, kind: 'barrel', n: 3, lat: 6 }, { path: 1, at: 0.55, kind: 'crate', n: 3, lat: 0 },
        ],
        items: [
            { path: 'main', at: 0.05, n: 3 }, { path: 'main', at: 0.2, n: 2 }, { path: 'main', at: 0.36, n: 3 }, { path: 'main', at: 0.5, n: 2 }, { path: 'main', at: 0.68, n: 3 }, { path: 'main', at: 0.88, n: 3 },
            { path: 0, at: 0.75, n: 2 }, { path: 1, at: 0.4, n: 2 },
        ],
    },
    {
        id: 'oil', name: 'Olajmező', blurb: 'Bólogató kutak, lángoló fáklyák, és egy olajtó, amit át kell ugratni.',
        theme: 'oil', light: 'night', width: 17, seed: 83,
        main: [[0, 0], [90, -5], [165, -22], [215, -75], [285, -82], [320, -20], [280, 42], [205, 60], [182, 115], [225, 162], [185, 215], [95, 208], [40, 155], [-35, 142], [-90, 185], [-160, 165], [-172, 90], [-125, 35], [-70, 5]],
        branches: [
            { name: 'Csővezeték', a: 5, b: 9, pts: [[318, 55], [275, 118]], width: 10, kind: 'dirt' },
            { name: 'Olajtó', a: 11, b: 14, pts: [[25, 208], [-35, 208]], width: 10, kind: 'dirt' },
        ],
        water: [{ pts: [[2, 260], [-4, 208], [-2, 186]], width: 14 }],
        ramps: [{ path: 1, at: 0.42, len: 8, h: 1.8, w: 8 }, { path: 0, at: 0.4, len: 7, h: 1.3, w: 7 }, { path: 'main', at: 0.88, len: 7, h: 1.3, w: 7, lat: 4 }],
        clutter: [
            { path: 'main', at: 0.08, kind: 'barrel', n: 4, lat: 5 }, { path: 'main', at: 0.24, kind: 'crate', n: 3, lat: -6 }, { path: 'main', at: 0.4, kind: 'tyres', n: 4, lat: 5 },
            { path: 'main', at: 0.55, kind: 'barrel', n: 2, lat: -5 }, { path: 'main', at: 0.72, kind: 'tyres', n: 3, lat: 6 }, { path: 'main', at: 0.93, kind: 'crate', n: 4, lat: 4 }, { path: 0, at: 0.62, kind: 'barrel', n: 3, lat: 0 },
        ],
        items: [
            { path: 'main', at: 0.05, n: 3 }, { path: 'main', at: 0.18, n: 3 }, { path: 'main', at: 0.33, n: 2 }, { path: 'main', at: 0.48, n: 3 }, { path: 'main', at: 0.65, n: 3 }, { path: 'main', at: 0.82, n: 3 },
            { path: 0, at: 0.75, n: 2 }, { path: 1, at: 0.8, n: 2 },
        ],
    },
    {
        id: 'winter', name: 'Nukleáris tél', blurb: 'Hó, tükörjég és fel nem robbant bombák. Aki itt kapkod, az csúszik.',
        theme: 'winter', light: 'day', width: 19, seed: 131,
        main: [[0, 0], [90, -8], [170, 10], [225, 65], [215, 140], [150, 178], [80, 162], [30, 195], [-45, 215], [-125, 190], [-162, 125], [-128, 62], [-165, 5], [-140, -52], [-70, -45]],
        branches: [
            { name: 'Befagyott tó', a: 2, b: 6, pts: [[150, 60], [112, 112]], width: 12, kind: 'ice' },
            { name: 'Nagy kráter', a: 8, b: 11, pts: [[-62, 158], [-84, 104]], width: 11, kind: 'dirt' },
        ],
        water: [{ pts: [[-73.5, 130.5], [-72.5, 131]], width: 17 }],
        lakes: [{ x: 132, y: 86, rx: 44, ry: 36 }],
        ice: [
            { path: 'main', at: 0.1, len: 26, w: 9, lat: -3 }, { path: 'main', at: 0.235, len: 34, w: 12, lat: 2 }, { path: 'main', at: 0.4, len: 24, w: 10, lat: 4 },
            { path: 'main', at: 0.53, len: 30, w: 9, lat: -4 }, { path: 'main', at: 0.66, len: 28, w: 12, lat: 1 }, { path: 'main', at: 0.8, len: 24, w: 10, lat: -3 }, { path: 'main', at: 0.93, len: 22, w: 8, lat: 4 },
        ],
        craters: [{ path: 'main', at: 0.155, lat: 5, r: 3.6 }, { path: 'main', at: 0.33, lat: -5, r: 3.2 }, { path: 'main', at: 0.475, lat: 4, r: 4 }, { path: 'main', at: 0.605, lat: -5, r: 3.4 }, { path: 'main', at: 0.87, lat: 5, r: 3.8 }],
        ramps: [{ path: 1, at: 0.33, len: 8, h: 1.8, w: 9 }, { path: 'main', at: 0.05, len: 7, h: 1.3, w: 7, lat: -4 }],
        clutter: [
            { path: 'main', at: 0.13, kind: 'bomb', n: 1, lat: -7 }, { path: 'main', at: 0.29, kind: 'bomb', n: 1, lat: 6.5 }, { path: 'main', at: 0.44, kind: 'barrel', n: 3, lat: -6 }, { path: 'main', at: 0.575, kind: 'bomb', n: 1, lat: 6.5 },
            { path: 'main', at: 0.72, kind: 'crate', n: 4, lat: -5 }, { path: 'main', at: 0.84, kind: 'bomb', n: 1, lat: -7 }, { path: 0, at: 0.55, kind: 'bomb', n: 1, lat: 4 }, { path: 1, at: 0.8, kind: 'barrel', n: 2, lat: 3 },
        ],
        items: [
            { path: 'main', at: 0.07, n: 3 }, { path: 'main', at: 0.2, n: 3 }, { path: 'main', at: 0.36, n: 2 }, { path: 'main', at: 0.5, n: 3 }, { path: 'main', at: 0.63, n: 3 }, { path: 'main', at: 0.76, n: 2 }, { path: 'main', at: 0.95, n: 3 },
            { path: 0, at: 0.35, n: 2 }, { path: 0, at: 0.72, n: 2 }, { path: 1, at: 0.72, n: 2 },
        ],
    },
    {
        id: 'city', name: 'Halott város', blurb: 'Derékszögű utcák, magas házak. Fékezz és kormányozz egyszerre: a kocsi farral fordul.',
        theme: 'city', light: 'night', width: 18, seed: 151, square: 13,
        main: [[0, 0], [100, 0], [165, 0], [165, 80], [245, 80], [245, 160], [245, 240], [150, 240], [80, 240], [80, 160], [0, 160], [0, 240], [-70, 240], [-165, 240], [-165, 170], [-165, 80], [-80, 80], [-80, 38], [-80, 0]],
        branches: [
            { name: 'Csatornaugrás', a: 7, b: 12, pts: [[112, 240], [112, 290], [-32, 290], [-32, 240]], width: 11, kind: 'asphalt', square: 11 },
            { name: 'Városi park', a: 14, b: 17, pts: [[-152, 128], [-104, 104]], width: 10, kind: 'dirt' },
        ],
        water: [{ pts: [[36, 345], [36, 312], [36, 268], [36, 256]], width: 13 }],
        ramps: [{ path: 0, at: 0.462, len: 8, h: 1.8, w: 9 }, { path: 'main', at: 0.665, len: 7, h: 1.3, w: 7, lat: 4 }],
        clutter: [
            { path: 'main', at: 0.05, kind: 'cone', n: 5, lat: 5 }, { path: 'main', at: 0.2, kind: 'crate', n: 3, lat: -5 }, { path: 'main', at: 0.31, kind: 'barrel', n: 3, lat: 5.5 }, { path: 'main', at: 0.47, kind: 'tyres', n: 3, lat: -5 },
            { path: 'main', at: 0.73, kind: 'barrel', n: 3, lat: -5.5 }, { path: 'main', at: 0.88, kind: 'crate', n: 3, lat: 5 }, { path: 0, at: 0.72, kind: 'barrel', n: 2, lat: 2.5 }, { path: 1, at: 0.5, kind: 'crate', n: 2, lat: -2 },
        ],
        items: [
            { path: 'main', at: 0.07, n: 3 }, { path: 'main', at: 0.155, n: 2 }, { path: 'main', at: 0.26, n: 3 }, { path: 'main', at: 0.37, n: 3 }, { path: 'main', at: 0.51, n: 2 }, { path: 'main', at: 0.7, n: 3 }, { path: 'main', at: 0.8, n: 3 }, { path: 'main', at: 0.96, n: 3 },
            { path: 0, at: 0.62, n: 2 }, { path: 1, at: 0.6, n: 2 },
        ],
        // cars left at the kerb
        hazards: [[0.03, 7.4], [0.045, -7.4], [0.175, 7.4], [0.28, -7.4], [0.295, -7.4], [0.35, 7.4], [0.62, -7.4], [0.64, -7.4], [0.7, 7.6], [0.775, -7.4], [0.83, 7.4], [0.95, -7.4]].map(([at, lat]) => ({ at, lat, kind: 'wreck', turn: 0.06 })),
    },
    // ---- hunts: `hunt` names an entry of HUNTS (foes.js); `hazards` are wrecks on the road ----
    {
        id: 'convoy', name: 'Konvojtámadás', blurb: 'Széles országút, egy tanker és hét kísérő. Robbantsd fel, vagy foglald el.',
        theme: 'desert', light: 'sunset', width: 30, seed: 97, hunt: 'convoy',
        main: [[-250, -130], [-90, -142], [80, -128], [250, -135], [345, -95], [385, 0], [345, 95], [250, 132], [80, 142], [-90, 126], [-250, 135], [-345, 95], [-385, 0], [-345, -92]],
        branches: [], water: [], ramps: [{ path: 'main', at: 0.2, len: 8, h: 1.5, w: 7, lat: 8 }, { path: 'main', at: 0.68, len: 8, h: 1.5, w: 7, lat: -8 }],
        clutter: [{ path: 'main', at: 0.13, kind: 'barrel', n: 4, lat: 9 }, { path: 'main', at: 0.38, kind: 'barrel', n: 4, lat: -9 }, { path: 'main', at: 0.6, kind: 'barrel', n: 4, lat: 9 }, { path: 'main', at: 0.86, kind: 'barrel', n: 4, lat: -9 }],
        items: [{ path: 'main', at: 0.030, n: 2 }, { path: 'main', at: 0.092, n: 3 }, { path: 'main', at: 0.155, n: 2 }, { path: 'main', at: 0.217, n: 3 }, { path: 'main', at: 0.280, n: 2 }, { path: 'main', at: 0.343, n: 3 }, { path: 'main', at: 0.405, n: 2 }, { path: 'main', at: 0.468, n: 3 }, { path: 'main', at: 0.530, n: 2 }, { path: 'main', at: 0.593, n: 3 }, { path: 'main', at: 0.655, n: 2 }, { path: 'main', at: 0.718, n: 3 }, { path: 'main', at: 0.780, n: 2 }, { path: 'main', at: 0.843, n: 3 }, { path: 'main', at: 0.905, n: 2 }, { path: 'main', at: 0.968, n: 3 }],
        hazards: [
            { at: 0.050, lat: -7.1, kind: 'wreck', turn: 2.0 }, { at: 0.080, lat: -5.9, kind: 'wreck', turn: 1.3 }, { at: 0.084, lat: 5.3, kind: 'wreck', turn: 2.4 },
            { at: 0.113, lat: -6.7, kind: 'pile', turn: 1.6 }, { at: 0.141, lat: -9.7, kind: 'wreck', turn: 1.0 }, { at: 0.176, lat: -9.7, kind: 'wreck', turn: 2.2 },
            { at: 0.210, lat: -6.4, kind: 'pile', turn: 1.1 }, { at: 0.214, lat: 5.8, kind: 'wreck', turn: 2.3 }, { at: 0.245, lat: 6.0, kind: 'wreck', turn: 1.8 },
            { at: 0.277, lat: -6.5, kind: 'wreck', turn: 1.5 }, { at: 0.302, lat: 5.6, kind: 'pile', turn: 1.1 }, { at: 0.335, lat: 9.8, kind: 'wreck', turn: 1.6 },
            { at: 0.339, lat: -8.8, kind: 'wreck', turn: 1.4 }, { at: 0.366, lat: 7.8, kind: 'wreck', turn: 1.0 }, { at: 0.393, lat: -6.0, kind: 'pile', turn: 1.5 },
            { at: 0.429, lat: 9.0, kind: 'wreck', turn: 0.8 }, { at: 0.461, lat: -7.6, kind: 'wreck', turn: 0.9 }, { at: 0.465, lat: 6.9, kind: 'wreck', turn: 1.8 },
            { at: 0.488, lat: 7.7, kind: 'pile', turn: 1.7 }, { at: 0.520, lat: -10.0, kind: 'wreck', turn: 0.7 }, { at: 0.545, lat: -7.0, kind: 'wreck', turn: 1.7 },
            { at: 0.579, lat: -7.2, kind: 'pile', turn: 0.9 }, { at: 0.583, lat: 6.5, kind: 'wreck', turn: 1.5 }, { at: 0.604, lat: -10.0, kind: 'wreck', turn: 2.5 },
            { at: 0.636, lat: 5.7, kind: 'wreck', turn: 1.1 }, { at: 0.672, lat: 9.8, kind: 'pile', turn: 2.3 }, { at: 0.704, lat: -7.0, kind: 'wreck', turn: 0.9 },
            { at: 0.708, lat: 6.3, kind: 'wreck', turn: 1.4 }, { at: 0.730, lat: 8.5, kind: 'wreck', turn: 0.8 }, { at: 0.761, lat: 5.8, kind: 'pile', turn: 0.9 },
            { at: 0.794, lat: 10.5, kind: 'wreck', turn: 1.7 }, { at: 0.823, lat: -7.7, kind: 'wreck', turn: 0.9 }, { at: 0.827, lat: 6.9, kind: 'wreck', turn: 0.6 },
            { at: 0.848, lat: -8.5, kind: 'pile', turn: 2.5 }, { at: 0.879, lat: 8.5, kind: 'wreck', turn: 1.2 }, { at: 0.904, lat: 9.4, kind: 'wreck', turn: 1.4 },
            { at: 0.940, lat: 6.6, kind: 'pile', turn: 1.4 }, { at: 0.944, lat: -5.9, kind: 'wreck', turn: 1.5 }, { at: 0.966, lat: 6.8, kind: 'wreck', turn: 2.4 },
        ],
    },
    {
        id: 'boss', name: 'Vastrón', blurb: 'A Vaskirálynő saját pályája. Egyikőtök itt marad.',
        theme: 'junk', light: 'night', width: 25, seed: 113, hunt: 'boss',
        main: [[0, -100], [100, -110], [190, -80], [225, 0], [190, 85], [95, 108], [0, 92], [-95, 108], [-190, 85], [-225, 0], [-190, -80], [-100, -110]],
        branches: [], water: [], ramps: [{ path: 'main', at: 0.3, len: 8, h: 1.6, w: 8, lat: 5 }, { path: 'main', at: 0.75, len: 8, h: 1.6, w: 8, lat: -5 }],
        clutter: [{ path: 'main', at: 0.16, kind: 'barrel', n: 4, lat: 7 }, { path: 'main', at: 0.46, kind: 'barrel', n: 4, lat: -7 }, { path: 'main', at: 0.9, kind: 'barrel', n: 4, lat: 7 }],
        items: [{ path: 'main', at: 0.050, n: 2 }, { path: 'main', at: 0.161, n: 3 }, { path: 'main', at: 0.272, n: 2 }, { path: 'main', at: 0.383, n: 3 }, { path: 'main', at: 0.494, n: 2 }, { path: 'main', at: 0.606, n: 3 }, { path: 'main', at: 0.717, n: 2 }, { path: 'main', at: 0.828, n: 3 }, { path: 'main', at: 0.939, n: 2 }],
        hazards: [
            { at: 0.070, lat: 4.8, kind: 'wreck', turn: 0.6 }, { at: 0.153, lat: 5.0, kind: 'wreck', turn: 0.9 }, { at: 0.237, lat: -5.7, kind: 'pile', turn: 1.0 },
            { at: 0.320, lat: 4.2, kind: 'wreck', turn: 2.4 }, { at: 0.403, lat: -8.0, kind: 'wreck', turn: 1.3 }, { at: 0.487, lat: -6.0, kind: 'wreck', turn: 0.7 },
            { at: 0.570, lat: -7.7, kind: 'pile', turn: 1.7 }, { at: 0.653, lat: -5.3, kind: 'wreck', turn: 1.9 }, { at: 0.737, lat: 7.3, kind: 'wreck', turn: 1.6 },
            { at: 0.820, lat: 5.4, kind: 'wreck', turn: 1.3 }, { at: 0.903, lat: 4.3, kind: 'pile', turn: 2.5 }, { at: 0.987, lat: -4.2, kind: 'wreck', turn: 2.4 },
        ],
    },
];

// ---------- the same circuits, mirrored and the other way round ----------
// The id carries it: 'docks-m', 'docks-r', 'docks-mr'.
export const TWISTS = { '': 'Eredeti', m: 'Tükrözött', r: 'Visszafelé', mr: 'Tükrözött, visszafelé' };
function mirrored(d) {
    const p = ([x, y]) => [-x, y], lat = (o) => (o.lat ? { ...o, lat: -o.lat } : o);
    return {
        ...d, main: d.main.map(p), branches: d.branches.map((b) => ({ ...b, pts: b.pts.map(p) })), water: d.water.map((w) => ({ ...w, pts: w.pts.map(p) })),
        ships: d.ships?.map((s) => ({ ...s, x: -s.x, a: Math.PI - s.a, props: s.props.map(([k, u, v, ...o]) => [k, u, -v, ...o]) })),
        lakes: d.lakes?.map((l) => ({ ...l, x: -l.x })), ice: d.ice?.map(lat), craters: d.craters?.map(lat), ramps: d.ramps.map(lat), clutter: d.clutter.map(lat),
        hazards: d.hazards?.map((h) => ({ ...lat(h), turn: -h.turn })),
    };
}
// `backwards` tells the builder to put the ramps on the other side of what they jump.
function reversed(d) {
    const N = d.main.length, turn = (o) => ({ ...o, at: 1 - o.at, ...(o.lat ? { lat: -o.lat } : {}) });
    return {
        ...d, backwards: true, main: [d.main[0], ...d.main.slice(1).reverse()],
        branches: d.branches.map((b) => ({ ...b, a: (N - b.b) % N, b: (N - b.a) % N, pts: [...b.pts].reverse() })),
        ice: d.ice?.map(turn), craters: d.craters?.map(turn), ramps: d.ramps.map(turn), clutter: d.clutter.map(turn), items: d.items.map(turn), hazards: d.hazards?.map(turn),
    };
}
const made = new Map(TRACKS.map((t) => [t.id, Object.assign(t, { base: t.id, twist: '' })]));
export function trackById(id) {
    if (made.has(id)) return made.get(id);
    const [base, twist] = id.split('-');
    let d = made.get(base);
    if (!d || !TWISTS[twist]) return null;
    if (twist.includes('m')) d = mirrored(d);
    if (twist.includes('r')) d = reversed(d);
    d = { ...d, id, base, twist, preview: undefined };
    made.set(id, d);
    return d;
}
