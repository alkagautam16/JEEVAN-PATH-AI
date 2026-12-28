import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { Layout } from './components/layout/Layout';
import { HomePage } from './pages/HomePage';
import { HospitalsPage } from './pages/HospitalsPage';
import { HospitalDetailPage } from './pages/HospitalDetailPage';
import { DoctorsPage } from './pages/DoctorsPage';
import { DoctorProfilePage } from './pages/DoctorProfilePage';
import { SpecialtiesPage } from './pages/SpecialtiesPage';
import { AppointmentsPage } from './pages/AppointmentsPage';
import { OnlineConsultationPage } from './pages/OnlineConsultationPage';
import { AboutPage } from './pages/AboutPage';
import { AuthPage } from './pages/AuthPage';
import { PatientDashboardPage } from './pages/PatientDashboardPage';
import { HospitalDashboardPage } from './pages/HospitalDashboardPage';
import { DoctorDashboardPage } from './pages/DoctorDashboardPage';
import { ConsultationRoomPage } from './pages/ConsultationRoomPage';

export const App: React.FC = () => {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Layout>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/hospitals" element={<HospitalsPage />} />
            <Route path="/hospitals/:id" element={<HospitalDetailPage />} />
            <Route path="/doctors" element={<DoctorsPage />} />
            <Route path="/doctors/:id" element={<DoctorProfilePage />} />
            <Route path="/specialties" element={<SpecialtiesPage />} />
            <Route path="/appointments" element={<AppointmentsPage />} />
            <Route path="/online-consultation" element={<OnlineConsultationPage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/auth" element={<AuthPage />} />
            <Route path="/dashboard" element={<PatientDashboardPage />} />
            <Route path="/hospital-dashboard" element={<HospitalDashboardPage />} />
            <Route path="/doctor-dashboard" element={<DoctorDashboardPage />} />
            <Route
              path="/consultation-room/:appointmentId"
              element={<ConsultationRoomPage />}
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Layout>
      </BrowserRouter>
    </AuthProvider>
  );
};

export default App;
