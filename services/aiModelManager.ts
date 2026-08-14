import { AI_MODELS, AIUsageType } from './aiModelConfig';

export const getModelForUsage = (usage: AIUsageType): string => {
  return AI_MODELS[usage];
};
