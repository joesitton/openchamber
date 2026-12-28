import React from 'react';
import { AboutSettings } from '@/components/sections/openchamber/AboutSettings';
import { forkBuild } from '@/lib/fork/forkBuild';
import { ForkAbout } from './ForkAbout';

export const AboutPage: React.FC = () => (forkBuild ? <ForkAbout build={forkBuild} /> : <AboutSettings />);
