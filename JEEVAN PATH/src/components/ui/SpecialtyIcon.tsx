import React from 'react';
import {
  type LucideIcon,
  Heart,
  Sparkles,
  Bone,
  Brain,
  Baby,
  HeartHandshake,
  Smile,
  Eye,
  Activity,
  Stethoscope,
  Thermometer,
  Droplet,
  Ear,
  Wind,
  ShieldPlus,
  Filter,
  BrainCircuit,
  Ribbon,
  SlidersHorizontal,
  Dumbbell,
  Apple,
  Scissors,
} from 'lucide-react';
import { SpecialtyIconName } from '../../data/platformData';

const ICON_MAP: Record<SpecialtyIconName, LucideIcon> = {
  heart: Heart,
  sparkles: Sparkles,
  bone: Bone,
  brain: Brain,
  baby: Baby,
  'heart-handshake': HeartHandshake,
  smile: Smile,
  eye: Eye,
  activity: Activity,
  stethoscope: Stethoscope,
  thermometer: Thermometer,
  droplet: Droplet,
  ear: Ear,
  wind: Wind,
  'shield-plus': ShieldPlus,
  filter: Filter,
  'brain-circuit': BrainCircuit,
  ribbon: Ribbon,
  sliders: SlidersHorizontal,
  dumbbell: Dumbbell,
  apple: Apple,
  scissors: Scissors,
};

interface SpecialtyIconProps {
  name: SpecialtyIconName;
  size?: number;
}

export const SpecialtyIcon: React.FC<SpecialtyIconProps> = ({ name, size = 19 }) => {
  const Icon = ICON_MAP[name] || Stethoscope;
  return <Icon size={size} />;
};
