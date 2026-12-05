import { model } from 'mongoose';
import { createLibraryTermSchema } from './libraryTerm';

const ExerciseEquipment = model('ExerciseEquipment', createLibraryTermSchema());

export { ExerciseEquipment };
