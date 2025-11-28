const fs = require('fs');
const path = require('path');

const ASSETS_DIR = path.join(__dirname, '../public/assets');
const BALLS_DIR = path.join(ASSETS_DIR, 'balls');
const TABLE_DIR = path.join(ASSETS_DIR, 'table');
const EFFECTS_DIR = path.join(ASSETS_DIR, 'effects');

// Ensure directories exist
[BALLS_DIR, TABLE_DIR, EFFECTS_DIR].forEach(dir => {
    if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
    }
});

const colors = {
    1: '#FDD835', // Yellow
    2: '#1E88E5', // Blue
    3: '#E53935', // Red
    4: '#8E24AA', // Purple
    5: '#FB8C00', // Orange
    6: '#43A047', // Green
    7: '#795548', // Maroon (Brownish)
    8: '#212121', // Black
};

function generateBallSvg(number) {
    const isStriped = number > 8;
    const colorIndex = isStriped ? number - 8 : number;
    const color = colors[colorIndex];
    const white = '#FFFFFF';
    const textColor = number === 8 ? white : '#000000'; // Black text mostly, white for 8-ball? Actually standard is black number on white circle usually.
    // Standard pool balls:
    // Solids: Color ball, white circle with number.
    // Stripes: White ball, color stripe, white circle with number.
    
    // Let's simplify:
    // Solids: Full color background, small white circle, black number.
    // Stripes: White background, color stripe (horizontal), small white circle, black number.
    // 8-ball: Black background, white circle, black number.

    let svgContent = '';
    
    if (isStriped) {
        // Stripe
        svgContent = `
            <circle cx="50" cy="50" r="48" fill="${white}" stroke="black" stroke-width="1"/>
            <rect x="5" y="25" width="90" height="50" fill="${color}" clip-path="url(#ballClip)"/>
            <defs>
                <clipPath id="ballClip">
                    <circle cx="50" cy="50" r="48"/>
                </clipPath>
            </defs>
        `;
    } else {
        // Solid
        svgContent = `<circle cx="50" cy="50" r="48" fill="${color}" stroke="black" stroke-width="1"/>`;
    }

    // Number circle
    svgContent += `
        <circle cx="50" cy="50" r="20" fill="white"/>
        <text x="50" y="56" font-family="Arial, sans-serif" font-size="24" text-anchor="middle" fill="black" font-weight="bold">${number}</text>
    `;
    
    // Shine
    svgContent += `
        <ellipse cx="30" cy="30" rx="15" ry="10" fill="white" opacity="0.3" transform="rotate(-45 30 30)"/>
    `;

    return `<svg width="100" height="100" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
        ${svgContent}
    </svg>`;
}

// Generate Balls 1-15
for (let i = 1; i <= 15; i++) {
    fs.writeFileSync(path.join(BALLS_DIR, `${i}.svg`), generateBallSvg(i));
    console.log(`Generated ball ${i}`);
}

// Generate Cue Ball (0)
const cueBallSvg = `<svg width="100" height="100" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
    <circle cx="50" cy="50" r="48" fill="#FFFFFF" stroke="#E0E0E0" stroke-width="1"/>
    <ellipse cx="30" cy="30" rx="15" ry="10" fill="white" opacity="0.5" transform="rotate(-45 30 30)"/>
</svg>`;
fs.writeFileSync(path.join(BALLS_DIR, `cue.svg`), cueBallSvg);
console.log('Generated cue ball');


// Generate Table
// Simple green rectangle with pockets
const tableSvg = `<svg width="800" height="400" viewBox="0 0 800 400" xmlns="http://www.w3.org/2000/svg">
    <!-- Border -->
    <rect x="0" y="0" width="800" height="400" rx="20" fill="#5D4037"/>
    <!-- Felt -->
    <rect x="40" y="40" width="720" height="320" rx="10" fill="#2E7D32"/>
    
    <!-- Pockets -->
    <circle cx="40" cy="40" r="25" fill="#1A1A1A"/>
    <circle cx="400" cy="35" r="25" fill="#1A1A1A"/>
    <circle cx="760" cy="40" r="25" fill="#1A1A1A"/>
    
    <circle cx="40" cy="360" r="25" fill="#1A1A1A"/>
    <circle cx="400" cy="365" r="25" fill="#1A1A1A"/>
    <circle cx="760" cy="360" r="25" fill="#1A1A1A"/>
    
    <!-- Diamonds / Sights (optional) -->
    <circle cx="220" cy="20" r="3" fill="#BCAAA4"/>
    <circle cx="580" cy="20" r="3" fill="#BCAAA4"/>
    <circle cx="220" cy="380" r="3" fill="#BCAAA4"/>
    <circle cx="580" cy="380" r="3" fill="#BCAAA4"/>
</svg>`;
fs.writeFileSync(path.join(TABLE_DIR, `table.svg`), tableSvg);
console.log('Generated table');

// Generate Effects
// Impact
const impactSvg = `<svg width="100" height="100" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
    <path d="M50 0 L60 40 L100 50 L60 60 L50 100 L40 60 L0 50 L40 40 Z" fill="#FFEB3B" opacity="0.8"/>
</svg>`;
fs.writeFileSync(path.join(EFFECTS_DIR, `impact.svg`), impactSvg);
console.log('Generated impact effect');

