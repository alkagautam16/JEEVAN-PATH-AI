import React from 'react';
import { HeroSection } from '../components/home/HeroSection';
import { SpecialtiesSection } from '../components/home/SpecialtiesSection';
import { FeaturedHospitalsSection } from '../components/home/FeaturedHospitalsSection';
import { RecommendedDoctorsSection } from '../components/home/RecommendedDoctorsSection';
import { OnlineConsultationSection } from '../components/home/OnlineConsultationSection';
import { HowItWorksSection } from '../components/home/HowItWorksSection';
import { WhyChooseSection } from '../components/home/WhyChooseSection';
import { PatientFeedbackSection } from '../components/home/PatientFeedbackSection';

export const HomePage: React.FC = () => {
  return (
    <>
      <HeroSection />
      <SpecialtiesSection />
      <FeaturedHospitalsSection />
      <RecommendedDoctorsSection />
      <OnlineConsultationSection />
      <HowItWorksSection />
      <WhyChooseSection />
      <PatientFeedbackSection />
    </>
  );
};
