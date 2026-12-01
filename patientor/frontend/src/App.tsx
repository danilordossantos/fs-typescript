import { useState, useEffect } from "react";
import axios from "axios";
import { BrowserRouter as Router, Route, Link, Routes, Navigate } from "react-router-dom";
import { Box, Button, Divider, Container, Typography } from '@mui/material';

import { apiBaseUrl } from "./constants";
import { NonSensitivePatient, Diagnosis, LoggedUser, Patient } from "./types";

import patientService from "./services/patients";
import diagnosisService from './services/diagnoses';
import userStorage from "./services/userStorage";
import { setToken } from "./services/token";
import PatientListPage from "./components/PatientListPage";
import PatientPage from "./components/PatientPage";
import LoginPage from "./components/LoginPage";
import SignUpPage from "./components/SignUpPage";

// Read synchronously on first render, so a logged-in user is never sent to /login on reload.
const loadStoredUser = (): LoggedUser | null => {
  const user = userStorage.load();
  setToken(user?.token ?? null);
  return user;
};

const App = () => {
  const [user, setUser] = useState<LoggedUser | null>(loadStoredUser);
  const [patients, setPatients] = useState<NonSensitivePatient[]>([]);
  const [diagnoses, setDiagnoses] = useState<Diagnosis[]>([]);

  useEffect(() => {
    void axios.get<void>(`${apiBaseUrl}/ping`);
  }, []);

  // Patients and diagnoses require a token, so they are loaded once a user is logged in.
  useEffect(() => {
    if (!user) {
      return;
    }
    const fetchPatientList = async () => {
      const patients = await patientService.getAll();
      setPatients(patients);
    };
    const fetchDiagnosisList = async () => {
      const diagnoses = await diagnosisService.getAll();
      setDiagnoses(diagnoses);
    };
    void fetchPatientList();
    void fetchDiagnosisList();
  }, [user]);

  const handleLogin = (loggedUser: LoggedUser) => {
    userStorage.save(loggedUser);
    setToken(loggedUser.token);
    setUser(loggedUser);
  };

  const handleLogout = () => {
    userStorage.clear();
    setToken(null);
    setUser(null);
    setPatients([]);
    setDiagnoses([]);
  };

  const handlePatientUpdated = (patient: Patient) => {
    setPatients(patients.map(p => (p.id === patient.id
      ? { id: patient.id, name: patient.name, dateOfBirth: patient.dateOfBirth, gender: patient.gender, occupation: patient.occupation }
      : p)));
  };

  const handlePatientDeleted = (id: string) => {
    setPatients(patients.filter(p => p.id !== id));
  };

  return (
    <div className="App">
      <Router>
        <Container>
          <Typography variant="h3" sx={{ marginBottom: "0.5em" }}>
            Patientor
          </Typography>
          {user && (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
              <Button component={Link} to="/" variant="contained" color="primary">
                Home
              </Button>
              <Box sx={{ flexGrow: 1 }} />
              <Typography variant="body2">
                Logged in as <strong>{user.username}</strong>{user.role === 'admin' && ' (admin)'}
              </Typography>
              <Button variant="outlined" onClick={handleLogout}>
                Log out
              </Button>
            </Box>
          )}
          <Divider sx={{ marginY: 2 }} />
          <Routes>
            <Route
              path="/login"
              element={user ? <Navigate to="/" replace /> : <LoginPage onLogin={handleLogin} />}
            />
            <Route
              path="/signup"
              element={user ? <Navigate to="/" replace /> : <SignUpPage onLogin={handleLogin} />}
            />
            <Route
              path="/"
              element={user
                ? <PatientListPage patients={patients} setPatients={setPatients} />
                : <Navigate to="/login" replace />}
            />
            <Route
              path="/patients/:id"
              element={user
                ? <PatientPage
                    diagnoses={diagnoses}
                    user={user}
                    onPatientUpdated={handlePatientUpdated}
                    onPatientDeleted={handlePatientDeleted}
                  />
                : <Navigate to="/login" replace />}
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Container>
      </Router>
    </div>
  );
};

export default App;
