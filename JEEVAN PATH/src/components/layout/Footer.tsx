import React from 'react';
import { Link } from 'react-router-dom';
import { Logo } from '../ui/Logo';

export const Footer: React.FC = () => {
  const year = new Date().getFullYear();

  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer__grid">
          <div>
            <Logo inverted />
            <p className="footer__desc">
              JEEVAN PATH AI is an independent healthcare navigation platform helping
              patients find suitable hospitals, compare clinical facilities, explore
              verified specialists, and schedule in-clinic or online consultations.
            </p>
          </div>

          <div>
            <h3 className="footer__heading">Platform</h3>
            <ul className="footer__links">
              <li>
                <Link to="/hospitals" className="footer__link">
                  Find Hospitals
                </Link>
              </li>
              <li>
                <Link to="/doctors" className="footer__link">
                  Find Doctors
                </Link>
              </li>
              <li>
                <Link to="/specialties" className="footer__link">
                  Medical Specialties
                </Link>
              </li>
              <li>
                <Link to="/appointments" className="footer__link">
                  Appointments
                </Link>
              </li>
              <li>
                <Link to="/online-consultation" className="footer__link">
                  Online Consultation
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="footer__heading">Popular Specialties</h3>
            <ul className="footer__links">
              <li>
                <Link to="/doctors?specialty=cardiology" className="footer__link">
                  Cardiology
                </Link>
              </li>
              <li>
                <Link to="/doctors?specialty=orthopedics" className="footer__link">
                  Orthopedics
                </Link>
              </li>
              <li>
                <Link to="/doctors?specialty=pediatrics" className="footer__link">
                  Pediatrics
                </Link>
              </li>
              <li>
                <Link to="/doctors?specialty=general-medicine" className="footer__link">
                  General Medicine
                </Link>
              </li>
              <li>
                <Link to="/doctors?specialty=gynecology" className="footer__link">
                  Gynecology &amp; Obstetrics
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="footer__heading">Trust &amp; Access</h3>
            <ul className="footer__links">
              <li>
                <Link to="/about" className="footer__link">
                  About JEEVAN PATH AI
                </Link>
              </li>
              <li>
                <Link to="/about#verification" className="footer__link">
                  Verification Standards
                </Link>
              </li>
              <li>
                <Link to="/auth?mode=register" className="footer__link">
                  Create Patient Account
                </Link>
              </li>
              <li>
                <Link to="/auth?mode=login" className="footer__link">
                  Sign In
                </Link>
              </li>
              <li>
                <Link to="/about#contact" className="footer__link">
                  Partner Onboarding
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="footer__bottom">
          <span>&copy; {year} JEEVAN PATH AI. All rights reserved.</span>
          <span>
            Independent healthcare platform &middot; Not a medical emergency service.
            In an emergency, contact local emergency care immediately.
          </span>
        </div>
      </div>
    </footer>
  );
};
