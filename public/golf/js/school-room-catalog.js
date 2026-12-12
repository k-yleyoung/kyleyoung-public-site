import { buildElementaryCommons, buildHoganClassroom, buildTrainingClassroom } from './school-campus-classrooms.js';
import { buildElementaryGym } from './school-elementary-gym.js';
import { buildFirstGrade, buildLibrary, buildReadingAlcove } from './school-elementary-rooms.js';
import { buildFoodsClassroom, buildOriginalComputerLab, buildOriginalMediaCenter, buildPerformingArtsFoyer } from './school-high-school-additional-rooms.js';
import { buildGym } from './school-high-school-gym.js';
import { buildAuditorium, buildHighCafeteria } from './school-high-school-rooms.js';
import { buildArtRoom, buildMathRoom, buildMiddleCafeteria, buildScience } from './school-middle-rooms.js';
import { buildAutoShop, buildWeldingShop } from './school-technical-rooms.js';

const highSchool = 'Chillicothe High School';
const elementary = 'Chillicothe Elementary School';
const middle = 'Chillicothe Middle School';
const technical = 'Grand River Technical School';
const hogan = 'Bishop Hogan Memorial School';

export const schoolRooms = [
  {
    id: 'high-gym',
    campus: highSchool,
    name: 'Gymnasium',
    build: buildGym,
    lighting: { ambient: 1.41, ceiling: '#fff7eb', bounce: '#c6c3b5', key: 1.06 },
    viewpoints: [
      { name: 'From the bleachers', eye: [7.15, 4.3, 12.32], target: [-3.1, 3.4, -5.3], fov: 69 },
      { name: 'Center court', eye: [2.65, 1.64, 3.2], target: [-10.4, 4.03, -3.58], fov: 72 },
      { name: 'Scorer’s table', eye: [-0.3, 1.84, 7.38], target: [0.8, 3.53, -8.8], fov: 74 },
      { name: 'Dribbling drill', eye: [-5.07, 1.31, 3.3], target: [-3.15, 0.98, 0.2], fov: 54 },
    ],
  },
  {
    id: 'high-cafeteria',
    campus: highSchool,
    name: 'Cafeteria and commons',
    build: buildHighCafeteria,
    viewpoints: [
      { name: 'Dining tables', eye: [-6.9, 1.77, 6.77], target: [0.25, 1.61, -4.7], fov: 66 },
      { name: 'Serving counter', eye: [4.58, 1.7, 2.68], target: [7.1, 1.31, -1.38], fov: 64 },
      { name: 'Award display', eye: [2.4, 1.62, -3.58], target: [0.1, 1.66, -7.89], fov: 65 },
    ],
  },
  {
    id: 'high-auditorium',
    campus: highSchool,
    name: 'Performing Arts Center',
    build: buildAuditorium,
    lighting: { ambient: 1.16, ceiling: '#e2dee5', bounce: '#9a8b78', key: 0.48 },
    viewpoints: [
      { name: 'Center audience', eye: [1.2, 2.68, 7.35], target: [-0.35, 2.95, -7.25], fov: 53 },
      { name: 'Stage right', eye: [-7.15, 1.96, -3.86], target: [0.25, 2.46, -9.38], fov: 63 },
      { name: 'Across the seats', eye: [-5.48, 1.52, -4.1], target: [2.73, 1.95, 7.65], fov: 59 },
      { name: 'Choir rehearsal', eye: [-3.91, 2.42, -6.86], target: [0.72, 1.92, -9.18], fov: 57 },
    ],
  },
  {
    id: 'high-foyer',
    campus: highSchool,
    name: 'Performing Arts Center foyer',
    build: buildPerformingArtsFoyer,
    viewpoints: [
      { name: 'Reception tables', eye: [-3.91, 1.63, 6.89], target: [0.2, 1.57, -5.02], fov: 62 },
      { name: 'Window wall', eye: [4.46, 1.69, 3.97], target: [-4.18, 1.78, -1.3], fov: 62 },
    ],
  },
  {
    id: 'high-foods',
    campus: highSchool,
    name: 'Foods classroom',
    build: buildFoodsClassroom,
    viewpoints: [
      { name: 'From the worktables', eye: [-4.35, 1.68, 5.381], target: [0.59, 1.64, -4.11], fov: 64 },
      { name: 'Cooking islands', eye: [-2.91, 1.55, 1.47], target: [1.9, 1.18, -2.87], fov: 63 },
      { name: 'Mixing bowl', eye: [1.19, 1.67, -0.41], target: [0.29, 1.32, -2.41], fov: 53 },
    ],
  },
  {
    id: 'high-media-2001',
    campus: highSchool,
    name: 'Media center (2001)',
    build: buildOriginalMediaCenter,
    viewpoints: [
      { name: 'Circulation counter', eye: [-4.65, 1.67, 5.53], target: [1.51, 1.65, -4.16], fov: 66 },
      { name: 'Shaded study tables', eye: [5.63, 1.65, 4.98], target: [-0.8, 1.66, -3.24], fov: 63 },
    ],
  },
  {
    id: 'high-computer-2001',
    campus: highSchool,
    name: 'Computer lab (2001)',
    build: buildOriginalComputerLab,
    viewpoints: [
      { name: 'Desks and workstations', eye: [-4.05, 1.65, 3.84], target: [-0.07, 1.41, -2.78], fov: 67 },
      { name: 'CRT workstations', eye: [3.69, 1.56, 0.448], target: [1.39, 1.23, -3.52], fov: 62 },
    ],
  },
  {
    id: 'elementary-library',
    campus: elementary,
    name: 'Ann King Dickinson Library',
    build: buildLibrary,
    viewpoints: [
      { name: 'Reading area', eye: [2.85, 1.63, 4.85], target: [-2.1, 1.38, -2.45], fov: 66 },
      { name: 'Library shelves', eye: [-3.12, 1.37, 2.06], target: [-5.25, 1.1, -2.65], fov: 64 },
      { name: 'Circulation desk', eye: [3.44, 1.58, 1.73], target: [4.24, 1.51, -1.46], fov: 67 },
      { name: 'Story time', eye: [0.61, 1.12, 3.04], target: [-1.35, 1.22, 1.21], fov: 59 },
    ],
  },
  {
    id: 'elementary-alcove',
    campus: elementary,
    name: 'Honeycomb reading alcove',
    build: buildReadingAlcove,
    viewpoints: [
      { name: 'Reading wall', eye: [-2.22, 1.57, 0.7], target: [-0.27, 1.77, -3.58], fov: 61 },
      { name: 'Green alcove', eye: [-1.31, 1.36, -1.28], target: [-1.02, 1.345, -3.61], fov: 63 },
    ],
  },
  {
    id: 'elementary-first-grade',
    campus: elementary,
    name: 'First-grade classroom',
    build: buildFirstGrade,
    viewpoints: [
      { name: 'Student tables', eye: [-4.38, 1.57, 3.71], target: [-0.12, 1.38, -2.54], fov: 64 },
      { name: 'Storage wall', eye: [2.58, 1.52, -0.58], target: [-0.95, 1.33, -3.87], fov: 67 },
    ],
  },
  {
    id: 'elementary-gym',
    campus: elementary,
    name: 'Gymnasium',
    build: buildElementaryGym,
    lighting: { ambient: 1.45, ceiling: '#fff7eb', bounce: '#c5c3b9', key: 1.08 },
    viewpoints: [
      { name: 'Sideline', eye: [7.36, 1.68, 6.8], target: [-2.06, 3.15, -6.03], fov: 67 },
      { name: 'Under the basket', eye: [-1.58, 1.64, -8.82], target: [0.46, 3.12, 6.66], fov: 69 },
      { name: 'Practice line', eye: [-1.89, 1.36, 3.54], target: [0.15, 0.93, -0.37], fov: 61 },
    ],
  },
  {
    id: 'elementary-commons',
    campus: elementary,
    name: 'Expansion commons',
    build: buildElementaryCommons,
    lighting: { ambient: 1.38, ceiling: '#ffffff', bounce: '#d6e6ea', key: 1.0 },
    viewpoints: [
      { name: 'Open seating', eye: [7.6, 1.7, 6.6], target: [-3, 1.6, -4], fov: 68 },
      { name: 'Window wall', eye: [-2, 1.6, 5.8], target: [1, 2.2, -7], fov: 66 },
      { name: 'Drawing table', eye: [-4.6, 1.45, 2.6], target: [-6.3, 0.85, 0.5], fov: 56 },
    ],
  },
  {
    id: 'middle-cafeteria',
    campus: middle,
    name: 'Cafeteria',
    build: buildMiddleCafeteria,
    viewpoints: [
      { name: 'Dining area', eye: [-5.95, 1.68, 7.91], target: [-0.65, 1.5, -7.64], fov: 67 },
      { name: 'Folding tables', eye: [3.37, 1.57, 8.15], target: [5.32, 1.12, 5.37], fov: 64 },
    ],
  },
  {
    id: 'middle-science',
    campus: middle,
    name: 'Science classroom',
    build: buildScience,
    viewpoints: [
      { name: 'Lab benches', eye: [-4.68, 1.67, 3.95], target: [0.68, 1.48, -3.28], fov: 67 },
      { name: 'Lab counter', eye: [3.14, 1.61, -1.82], target: [0.78, 1.57, -4.13], fov: 62 },
      { name: 'Solar system', eye: [-0.34, 1.58, 1.63], target: [-0.75, 2.21, -2.23], fov: 57 },
    ],
  },
  {
    id: 'middle-art',
    campus: middle,
    name: 'Art classroom',
    build: buildArtRoom,
    viewpoints: [
      { name: 'Worktables', eye: [-3.2, 1.67, 4.22], target: [1.12, 1.57, -3.39], fov: 64 },
      { name: 'Colored windows', eye: [0.14, 1.59, 0.9], target: [5.44, 1.79, 0.05], fov: 68 },
      { name: 'Watercolors', eye: [-0.79, 1.63, -0.29], target: [-2.29, 0.967, 0.23], fov: 53 },
    ],
  },
  {
    id: 'middle-math',
    campus: middle,
    name: 'Sixth-grade math classroom',
    build: buildMathRoom,
    viewpoints: [
      { name: 'Round tables', eye: [-4.54, 1.6, 3.9], target: [0.32, 1.53, -2.8], fov: 64 },
      { name: 'Tabletop materials', eye: [0.05, 1.57, 1.98], target: [1.96, 0.88, 0.24], fov: 61 },
    ],
  },
  {
    id: 'grts-auto',
    campus: technical,
    name: 'Automotive and collision shop',
    build: buildAutoShop,
    viewpoints: [
      { name: 'Vehicle bay', eye: [5.88, 1.77, 5.52], target: [-0.41, 1.98, -1.52], fov: 64 },
      { name: 'Alignment station', eye: [3.93, 1.62, 2.95], target: [1.25, 1.42, 0.61], fov: 63 },
      { name: 'Shop demonstration', eye: [5.25, 1.8, 2.52], target: [2.74, 1.36, 0.96], fov: 60 },
    ],
  },
  {
    id: 'grts-welding',
    campus: technical,
    name: 'Welding shop',
    build: buildWeldingShop,
    viewpoints: [
      { name: 'Work booths', eye: [5.72, 1.72, 5.57], target: [1.32, 2.23, -3.46], fov: 66 },
      { name: 'Lockers and curtains', eye: [-4.69, 1.63, -1.93], target: [-1.85, 1.72, -6.41], fov: 65 },
      { name: 'Project review', eye: [3.49, 1.7, 3.48], target: [3.02, 1.19, 0.37], fov: 53 },
    ],
  },
  {
    id: 'grts-training',
    campus: technical,
    name: 'Training classroom',
    build: buildTrainingClassroom,
    viewpoints: [
      { name: 'Presentation', eye: [3.6, 1.65, 4.2], target: [-0.8, 1.5, -4.4], fov: 64 },
      { name: 'Trainer bench', eye: [-1.4, 1.5, -0.9], target: [-4, 1.1, -3.3], fov: 60 },
      { name: 'Ceiling and seating', eye: [-4.6, 1.7, 4.2], target: [2.8, 2, -1.5], fov: 66 },
    ],
  },
  {
    id: 'hogan-classroom',
    campus: hogan,
    name: 'Classroom',
    build: buildHoganClassroom,
    viewpoints: [
      { name: 'Student desks', eye: [3.9, 1.6, 4], target: [-1.5, 1.2, -3], fov: 64 },
      { name: 'Teaching wall', eye: [-0.5, 1.45, 1], target: [0.2, 1.7, -4.2], fov: 60 },
      { name: 'Curtained windows', eye: [3.2, 1.5, -2.8], target: [-4.6, 1.6, 1.5], fov: 62 },
    ],
  },
];
