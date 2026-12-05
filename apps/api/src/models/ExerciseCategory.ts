import { model } from 'mongoose';
import { createLibraryTermSchema } from './libraryTerm';

const ExerciseCategory = model('ExerciseCategory', createLibraryTermSchema());

export { ExerciseCategory };
