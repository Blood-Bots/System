const fs = require('fs');
const path = require('path');

const bulkIcons = {};

try {
    const jsonPath = path.join(__dirname, '..', 'public', 'icons', 'iconsax-bulk', 'icons.json');
    if (fs.existsSync(jsonPath)) {
        const raw = fs.readFileSync(jsonPath, 'utf8');
        Object.assign(bulkIcons, JSON.parse(raw));
    }
} catch (e) {
    console.error('Failed to load icons.json:', e);
}

const additionalBulkIcons = {
    "volume-high": `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
<path d="M12.44 2.87009C11.51 2.33009 10.37 2.47009 9.57 3.23009L6.51 6.13009H4.5C3.12 6.13009 2 7.25009 2 8.63009V15.3701C2 16.7501 3.12 17.8701 4.5 17.8701H6.51L9.57 20.7701C10.09 21.2601 10.77 21.5101 11.45 21.5101C11.78 21.5101 12.12 21.4301 12.44 21.2601C13.37 20.7301 13.94 19.7401 13.94 18.6601V5.46009C13.94 4.39009 13.37 3.40009 12.44 2.87009Z" fill="currentColor"/>
<path opacity="0.4" d="M18.81 7.22021C18.42 7.02021 17.94 7.18021 17.74 7.57021C17.54 7.96021 17.7 8.44021 18.09 8.64021C19.26 9.25021 20 10.5302 20 12.0002C20 13.4702 19.26 14.7502 18.09 15.3602C17.7 15.5602 17.54 16.0402 17.74 16.4302C17.9 16.7502 18.22 16.9202 18.55 16.9202C18.72 16.9202 18.89 16.8702 19.04 16.7902C20.65 15.9502 21.67 14.0702 21.67 12.0002C21.67 9.93021 20.65 8.05021 18.81 7.22021Z" fill="currentColor"/>
<path opacity="0.4" d="M16.34 9.4502C15.95 9.2802 15.49 9.4702 15.32 9.8602C15.15 10.2502 15.34 10.7102 15.73 10.8802C16.14 11.0602 16.4 11.5102 16.4 12.0002C16.4 12.4902 16.14 12.9402 15.73 13.1202C15.34 13.2902 15.15 13.7502 15.32 14.1402C15.46 14.4502 15.77 14.6202 16.08 14.6202C16.22 14.6202 16.36 14.5802 16.49 14.5202C17.31 14.1602 17.84 13.1202 17.84 12.0002C17.84 10.8802 17.31 9.8402 16.34 9.4502Z" fill="currentColor"/>
</svg>`,
    "folder": `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
<path opacity="0.4" d="M22 13V17C22 20 20 22 17 22H7C4 22 2 20 2 17V7C2 4 4 2 7 2H8.5C10 2 10.33 2.44 10.9 3.2L12.4 5.2C12.78 5.7 13 6 14 6H17C20 6 22 7.5 22 10.5V13Z" fill="currentColor"/>
<path d="M22 13.0601V17.0001C22 20.0001 20 22.0001 17 22.0001H7C4 22.0001 2 20.0001 2 17.0001V13.0601C2.96 13.6801 4.18 14.0001 5.6 14.0001H18.4C19.82 14.0001 21.04 13.6801 22 13.0601Z" fill="currentColor"/>
</svg>`,
    "trash": `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
<path opacity="0.4" d="M21 5.98C17.67 5.65 14.32 5.48 10.98 5.48C9 5.48 7.02 5.58 5.04 5.78L3 5.98C2.59 6.02 2.22 5.72 2.18 5.31C2.14 4.9 2.44 4.53 2.85 4.49C4.89 4.29 6.94 4.19 8.98 4.19C12.42 4.19 15.86 4.36 19.3 4.7C19.34 4.7 19.38 4.7 19.42 4.7C19.79 4.7 20.12 4.98 20.17 5.36C20.21 5.77 19.91 6.14 19.5 6.18L21 5.98Z" fill="currentColor"/>
<path opacity="0.4" d="M8.5 4.97L8.72 3.66C8.88 2.71 9 2 10.69 2H13.31C15 2 15.13 2.75 15.28 3.67L15.5 4.97H8.5Z" fill="currentColor"/>
<path d="M18.85 9.14L18.2 19.21C18.09 20.78 18 22 15.21 22H8.79C6 22 5.91 20.78 5.8 19.21L5.15 9.14C5.12 8.73 5.43 8.37 5.84 8.34C6.25 8.31 6.61 8.62 6.64 9.03L7.29 19.11C7.36 20.14 7.4 20.5 8.79 20.5H15.21C16.6 20.5 16.64 20.14 16.71 19.11L17.36 9.03C17.39 8.62 17.75 8.31 18.16 8.34C18.57 8.37 18.88 8.73 18.85 9.14Z" fill="currentColor"/>
<path opacity="0.4" d="M10.33 16.5H13.66C14.07 16.5 14.41 16.16 14.41 15.75C14.41 15.34 14.07 15 13.66 15H10.33C9.92 15 9.58 15.34 9.58 15.75C9.58 16.16 9.92 16.5 10.33 16.5Z" fill="currentColor"/>
<path opacity="0.4" d="M9.5 12.5H14.5C14.91 12.5 15.25 12.16 15.25 11.75C15.25 11.34 14.91 11 14.5 11H9.5C9.09 11 8.75 11.34 8.75 11.75C8.75 12.16 9.09 12.5 9.5 12.5Z" fill="currentColor"/>
</svg>`,
    "lock": `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
<path d="M6 10V8C6 4.69 7 2 12 2C17 2 18 4.69 18 8V10H6Z" fill="currentColor"/>
<path opacity="0.4" d="M17 22H7C3 22 2 21 2 17V15C2 11 3 10 7 10H17C21 10 22 11 22 15V17C22 21 21 22 17 22Z" fill="currentColor"/>
<circle cx="12" cy="16" r="1.5" fill="#090a0c"/>
</svg>`,
    "unlock": `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
<path d="M12 2C7 2 6 4.69 6 8V10H15V8C15 6.34 14.66 4.5 12 2Z" fill="currentColor"/>
<path opacity="0.4" d="M17 22H7C3 22 2 21 2 17V15C2 11 3 10 7 10H17C21 10 22 11 22 15V17C22 21 21 22 17 22Z" fill="currentColor"/>
<circle cx="12" cy="16" r="1.5" fill="#090a0c"/>
</svg>`,
    "edit": `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
<path opacity="0.4" d="M11 2H9C4 2 2 4 2 9V15C2 20 4 22 9 22H15C20 22 22 20 22 15V13" fill="currentColor"/>
<path d="M16.04 3.02001L8.16 11.4C7.86 11.72 7.57 12.35 7.51 12.79L7.07 16.66C6.91 18.06 7.91 19.02 9.31 18.8L13.17 18.19C13.61 18.12 14.22 17.81 14.52 17.49L22.4 9.11001C23.51 7.93001 24.01 6.59001 22.25 4.93001C20.5 3.29001 19.18 3.86001 16.04 3.02001Z" fill="currentColor"/>
</svg>`,
    "send": `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
<path d="M7.39999 6.32003L15.89 2.58003C19.7 0.910026 21.77 3.00003 20.11 6.81003L16.37 15.3C14.47 19.67 11.36 19.67 9.46 15.3L8.35 12.8L5.85 11.69C1.48 9.79003 1.48 6.69003 7.39999 6.32003Z" fill="currentColor"/>
<path opacity="0.4" d="M10.11 13.6501L13.69 10.0601" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`,
    "eye": `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
<path opacity="0.4" d="M15.58 12C15.58 13.98 13.98 15.58 12 15.58C10.02 15.58 8.42 13.98 8.42 12C8.42 10.02 10.02 8.42 12 8.42C13.98 8.42 15.58 10.02 15.58 12Z" fill="currentColor"/>
<path d="M12 20.27C15.53 20.27 18.82 18.19 21.11 14.59C22.01 13.18 22.01 10.81 21.11 9.39999C18.82 5.79999 15.53 3.71999 12 3.71999C8.47 3.71999 5.18 5.79999 2.89 9.39999C1.99 10.81 1.99 13.18 2.89 14.59C5.18 18.19 8.47 20.27 12 20.27ZM12 6.41999C15.08 6.41999 17.58 8.91999 17.58 12C17.58 15.08 15.08 17.58 12 17.58C8.92 17.58 6.42 15.08 6.42 12C6.42 8.91999 8.92 6.41999 12 6.41999Z" fill="currentColor"/>
</svg>`,
    "palette": `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
<path d="M19.38 6.64999L17.35 4.61999C15.99 3.25999 14.41 3.22999 13.13 4.50999L12.01 5.62999L18.37 11.99L19.49 10.87C20.77 9.58999 20.74 8.00999 19.38 6.64999Z" fill="currentColor"/>
<path opacity="0.4" d="M16.96 13.41L10.59 7.04001L3.92 13.71C3.41 14.22 3.09 15.15 3.03 15.86L2.61 20.1C2.48 21.43 3.4 22.34 4.73 22.21L8.97 21.79C9.69 21.72 10.61 21.41 11.12 20.9L16.96 15.06C17.42 14.6 17.42 13.87 16.96 13.41Z" fill="currentColor"/>
</svg>`,
    "add-circle": `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
<path opacity="0.4" d="M12 22C17.5228 22 22 17.5228 22 12C22 6.47715 17.5228 2 12 2C6.47715 2 2 6.47715 2 12C2 17.5228 6.47715 22 12 22Z" fill="currentColor"/>
<path d="M12 7.75C12.41 7.75 12.75 8.09 12.75 8.5V11.25H15.5C15.91 11.25 16.25 11.59 16.25 12C16.25 12.41 15.91 12.75 15.5 12.75H12.75V15.5C12.75 15.91 12.41 16.25 12 16.25C11.59 16.25 11.25 15.91 11.25 15.5V12.75H8.5C8.09 12.75 7.75 12.41 7.75 12C7.75 11.59 8.09 11.25 8.5 11.25H11.25V8.5C11.25 8.09 11.59 7.75 12 7.75Z" fill="currentColor"/>
</svg>`,
    "tick-circle": `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
<path opacity="0.4" d="M12 22C17.5228 22 22 17.5228 22 12C22 6.47715 17.5228 2 12 2C6.47715 2 2 6.47715 2 12C2 17.5228 6.47715 22 12 22Z" fill="currentColor"/>
<path d="M10.58 15.58C10.38 15.58 10.19 15.5 10.05 15.35L7.22 12.52C6.93 12.23 6.93 11.75 7.22 11.46C7.51 11.17 7.99 11.17 8.28 11.46L10.58 13.76L15.72 8.62C16.01 8.33 16.49 8.33 16.78 8.62C17.07 8.91 17.07 9.39 16.78 9.68L11.11 15.35C10.97 15.5 10.77 15.58 10.58 15.58Z" fill="currentColor"/>
</svg>`,
    "hashtag": `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
<path opacity="0.4" d="M9.52 3.25L7.76 20.75" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
<path opacity="0.4" d="M16.24 3.25L14.48 20.75" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
<path d="M4 8.5H21" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
<path d="M3 15.5H20" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`,
    "gallery": `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
<path opacity="0.4" d="M9 22H15C20 22 22 20 22 15V9C22 4 20 2 15 2H9C4 2 2 4 2 9V15C2 20 4 22 9 22Z" fill="currentColor"/>
<path d="M9 10C10.1046 10 11 9.10457 11 8C11 6.89543 10.1046 6 9 6C7.89543 6 7 6.89543 7 8C7 9.10457 7.89543 10 9 10Z" fill="currentColor"/>
<path d="M2.67 18.95L7.6 15.64C8.39 15.11 9.53 15.17 10.24 15.78L10.57 16.07C11.35 16.74 12.61 16.74 13.39 16.07L17.55 12.5C18.33 11.83 19.59 11.83 20.37 12.5L22 13.9V15C22 20 20 22 15 22H9C4.58 22 2.87 20.46 2.67 18.95Z" fill="currentColor"/>
</svg>`,
    "calendar": `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
<path opacity="0.4" d="M21 8.5V17C21 20 19.5 22 16 22H8C4.5 22 3 20 3 17V8.5C3 5.5 4.5 3.5 8 3.5H16C19.5 3.5 21 5.5 21 8.5Z" fill="currentColor"/>
<path d="M8 2V5C8 5.41 8.34 5.75 8.75 5.75C9.16 5.75 9.5 5.41 9.5 5V2C9.5 1.59 9.16 1.25 8.75 1.25C8.34 1.25 8 1.59 8 2ZM14.5 2V5C14.5 5.41 14.84 5.75 15.25 5.75C15.66 5.75 16 5.41 16 5V2C16 1.59 15.66 1.25 15.25 1.25C14.84 1.25 14.5 1.59 14.5 2Z" fill="currentColor"/>
<path d="M3.5 9.09H20.5V10.59H3.5V9.09Z" fill="currentColor"/>
<circle cx="12" cy="15" r="1.2" fill="currentColor"/>
<circle cx="8" cy="15" r="1.2" fill="currentColor"/>
<circle cx="16" cy="15" r="1.2" fill="currentColor"/>
</svg>`,
    "arrow-circle-down": `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
<path opacity="0.4" d="M12 22C17.5228 22 22 17.5228 22 12C22 6.47715 17.5228 2 12 2C6.47715 2 2 6.47715 2 12C2 17.5228 6.47715 22 12 22Z" fill="currentColor"/>
<path d="M12 15.75C11.74 15.75 11.49 15.65 11.29 15.46L7.54 11.71C7.25 11.42 7.25 10.94 7.54 10.65C7.83 10.36 8.31 10.36 8.6 10.65L12 14.05L15.4 10.65C15.69 10.36 16.17 10.36 16.46 10.65C16.75 10.94 16.75 11.42 16.46 11.71L12.71 15.46C12.51 15.65 12.26 15.75 12 15.75Z" fill="currentColor"/>
</svg>`,
    "setting-4": `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
<path opacity="0.4" d="M19 22C18.59 22 18.25 21.66 18.25 21.25V2.75C18.25 2.34 18.59 2 19 2C19.41 2 19.75 2.34 19.75 2.75V21.25C19.75 21.66 19.41 22 19 22ZM12 22C11.59 22 11.25 21.66 11.25 21.25V2.75C11.25 2.34 11.59 2 12 2C12.41 2 12.75 2.34 12.75 2.75V21.25C12.75 21.66 12.41 22 12 22ZM5 22C4.59 22 4.25 21.66 4.25 21.25V2.75C4.25 2.34 4.59 2 5 2C5.41 2 5.75 2.34 5.75 2.75V21.25C5.75 21.66 5.41 22 5 22Z" fill="currentColor"/>
<path d="M5 12C6.65685 12 8 10.6569 8 9C8 7.34315 6.65685 6 5 6C3.34315 6 2 7.34315 2 9C2 10.6569 3.34315 12 5 12ZM12 18C13.6569 18 15 16.6569 15 15C15 13.3431 13.6569 12 12 12C10.3431 12 9 13.3431 9 15C9 16.6569 10.3431 18 12 18ZM19 10C20.6569 10 22 8.65685 22 7C22 5.34315 20.6569 4 19 4C17.3431 4 16 5.34315 16 7C16 8.65685 17.3431 10 19 10Z" fill="currentColor"/>
</svg>`,
    "save-2": `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
<path opacity="0.4" d="M21 7.5V17C21 20 19.5 22 16 22H8C4.5 22 3 20 3 17V7.5C3 4.5 4.5 2.5 8 2.5H16C19.5 2.5 21 4.5 21 7.5Z" fill="currentColor"/>
<path d="M16 2H8C4.5 2 3 4 3 7V8.5H21V7C21 4 19.5 2 16 2Z" fill="currentColor"/>
<circle cx="12" cy="15" r="2.5" fill="currentColor"/>
</svg>`,
    "hamberger-menu": `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
<path d="M21 7.75H3C2.59 7.75 2.25 7.41 2.25 7C2.25 6.59 2.59 6.25 3 6.25H21C21.41 6.25 21.75 6.59 21.75 7C21.75 7.41 21.41 7.75 21 7.75Z" fill="currentColor"/>
<path opacity="0.4" d="M21 12.75H3C2.59 12.75 2.25 12.41 2.25 12C2.25 11.59 2.59 11.25 3 11.25H21C21.41 11.25 21.75 11.59 21.75 12C21.75 12.41 21.41 12.75 21 12.75Z" fill="currentColor"/>
<path d="M21 17.75H3C2.59 17.75 2.25 17.41 2.25 17C2.25 16.59 2.59 16.25 3 16.25H21C21.41 16.25 21.75 16.59 21.75 17C21.75 17.41 21.41 17.75 21 17.75Z" fill="currentColor"/>
</svg>`
};

Object.assign(bulkIcons, additionalBulkIcons);

const aliasMap = {
    'layer-group': 'layer',
    'microphone-lines': 'microphone-2',
    'microphone': 'microphone-2',
    'voice': 'microphone-2',
    'plus': 'add-circle',
    'code': 'code-1',
    'trash-alt': 'trash',
    'pen-nib': 'edit',
    'pen': 'edit',
    'heading': 'document-text-1',
    'align-right': 'document-text-1',
    'image': 'gallery',
    'hand-pointer': 'magic-star',
    'users': 'profile-2user',
    'user-check': 'shield-security',
    'lock-open': 'unlock',
    'paper-plane': 'send',
    'undo': 'arrow-circle-left',
    'circle-check': 'tick-circle',
    'check-circle': 'tick-circle',
    'check': 'tick-circle',
    'overview': 'element-4',
    'dashboard': 'element-4',
    'roles': 'shield-security',
    'shield': 'shield-security',
    'user-shield': 'shield-security',
    'logs': 'document-text-1',
    'auto-replies': 'message-programming',
    'auto-interaction': 'magic-star',
    'temp-voice': 'microphone-2',
    'commands': 'command-square',
    'ticket': 'ticket-2',
    'tickets': 'ticket-2',
    'welcome': 'user-add',
    'settings': 'setting-2',
    'cog': 'setting-2',
    'search': 'search-normal-1',
    'bell': 'notification-bing',
    'notification': 'notification-bing',
    'close': 'close-circle',
    'times': 'close-circle',
    'back': 'arrow-circle-left',
    'forward': 'arrow-circle-right',
    'save': 'save-2',
    'archive-book': 'save-2',
    'chevron-down': 'arrow-circle-down',
    'arrow-down': 'arrow-circle-down',
    'sliders': 'setting-4',
    'filter': 'setting-4',
    'menu': 'hamberger-menu',
    'shield-alt': 'shield-security',
    'shield': 'shield-security',
    'robot': 'magic-star',
    'user-tie': 'crown-1',
    'terminal': 'code-circle',
    'undo': 'arrow-circle-left',
    'circle-check': 'tick-circle',
    'check-circle': 'tick-circle'
};

function getIconsaxSvg(iconName, customStyle = '', customClass = '') {
    if (!iconName) return '';
    const cleanName = iconName.toLowerCase().replace('fas ', '').replace('fa-', '').replace('far ', '').replace('fab ', '').trim();
    const key = aliasMap[cleanName] || cleanName;
    const rawSvg = bulkIcons[key] || bulkIcons[cleanName] || bulkIcons['element-4'];
    
    if (!rawSvg) return '';
    
    let processed = rawSvg.trim();
    
    if (customClass) {
        if (processed.includes('class="')) {
            processed = processed.replace('class="', `class="${customClass} `);
        } else {
            processed = processed.replace('<svg ', `<svg class="${customClass}" `);
        }
    }
    
    if (customStyle) {
        if (processed.includes('style="')) {
            processed = processed.replace('style="', `style="${customStyle} `);
        } else {
            processed = processed.replace('<svg ', `<svg style="${customStyle}" `);
        }
    }
    
    return processed;
}

module.exports = {
    bulkIcons,
    getIconsaxSvg
};
