import { useState, useEffect, useCallback } from "react";
import axios from "axios";
import { BrowserRouter as Router, Route, Link, Routes, Navigate } from "react-router-dom";
import { Box, Button, Divider, Container, Typography } from '@mui/material';

import { apiBaseUrl } from "./constants";
import { Diagnosis, LoadStatus, LoggedUser, Patient, PatientListItem } from "./types";

import patientService from "./services/patients";
import diagnosisService from './services/diagnoses';
import userStorage from "./services/userStorage";
import { onSessionEnded, setToken } from "./services/apiClient";
import PatientListPage from "./components/PatientListPage";
import PatientPage from "./components/PatientPage";
import LoginPage from "./components/LoginPage";
import { getErrorMessage, getErrorStatus, latestHealthCheckRating } from "./utils";
import SignUpPage from "./components/SignUpPage";
import AdminUsersPage from "./components/AdminUsersPage";

// Read synchronously on first render, so a logged-in user is never sent to /login on reload.
const loadStoredUser = (): LoggedUser | null => {
  const user = userStorage.load();
  setToken(user?.token ?? null);
  return user;
};

const App = () => {
  const [user, setUser] = useState<LoggedUser | null>(loadStoredUser);
  const [patients, setPatients] = useState<PatientListItem[]>([]);
  const [patientsStatus, setPatientsStatus] = useState<LoadStatus>({ state: 'loading' });
  const [diagnoses, setDiagnoses] = useState<Diagnosis[]>([]);
  const [diagnosesError, setDiagnosesError] = useState<string>();
  // Incremented by "Try again" to fetch the lists again.
  const [reloadCount, setReloadCount] = useState(0);
  // Shown on the login page after the session ended on its own (e.g. expired token).
  const [loginNotice, setLoginNotice] = useState<string>();

  // Only uses state setters, so it is stable and the subscription below runs once.
  const resetSessionState = useCallback(() => {
    setUser(null);
    setPatients([]);
    setPatientsStatus({ state: 'loading' });
    setDiagnoses([]);
    setDiagnosesError(undefined);
  }, []);

  // A 401 on any authenticated request ends the session (apiClient already cleared
  // the token and localStorage); the protected routes then redirect to /login.
  useEffect(() => onSessionEnded((message) => {
    setLoginNotice(message);
    resetSessionState();
  }), [resetSessionState]);

  useEffect(() => {
    void axios.get<void>(`${apiBaseUrl}/ping`);
  }, []);

  // Patients and diagnoses require a token, so they are loaded once a user is logged in.
  useEffect(() => {
    if (!user) {
      return;
    }
    // Ignores responses that arrive after logout or a retry.
    let ignore = false;
    const fetchPatientList = async () => {
      try {
        const data = await patientService.getAll();
        if (!ignore) {
          setPatients(data);
          setPatientsStatus({ state: 'loaded' });
        }
      } catch (error: unknown) {
        // 401 ends the session (see onSessionEnded), so there is nothing to show here.
        if (!ignore && getErrorStatus(error) !== 401) {
          setPatientsStatus({ state: 'error', message: getErrorMessage(error) });
        }
      }
    };
    const fetchDiagnosisList = async () => {
      try {
        const data = await diagnosisService.getAll();
        if (!ignore) {
          setDiagnoses(data);
          setDiagnosesError(undefined);
        }
      } catch (error: unknown) {
        if (!ignore && getErrorStatus(error) !== 401) {
          setDiagnosesError(getErrorMessage(error));
        }
      }
    };
    void fetchPatientList();
    void fetchDiagnosisList();
    return () => {
      ignore = true;
    };
  }, [user, reloadCount]);

  const retryLoading = () => {
    setPatientsStatus({ state: 'loading' });
    setReloadCount(count => count + 1);
  };

  const handleLogin = (loggedUser: LoggedUser) => {
    userStorage.save(loggedUser);
    setToken(loggedUser.token);
    setLoginNotice(undefined);
    setPatientsStatus({ state: 'loading' });
    setUser(loggedUser);
  };

  const handleLogout = () => {
    userStorage.clear();
    setToken(null);
    setLoginNotice(undefined);
    resetSessionState();
  };

  // Keeps the list row in sync after the patient or their entries change.
  const handlePatientUpdated = (patient: Patient) => {
    const row: PatientListItem = {
      id: patient.id,
      name: patient.name,
      dateOfBirth: patient.dateOfBirth,
      gender: patient.gender,
      occupation: patient.occupation,
      latestHealthCheckRating: latestHealthCheckRating(patient.entries),
    };
    setPatients(patients.map(p => (p.id === patient.id ? row : p)));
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
              {user.role === 'admin' && (
                <Button component={Link} to="/admin/users" variant="outlined" color="secondary">
                  Admin
                </Button>
              )}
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
              element={user ? <Navigate to="/" replace /> : <LoginPage onLogin={handleLogin} notice={loginNotice} />}
            />
            <Route
              path="/signup"
              element={user ? <Navigate to="/" replace /> : <SignUpPage onLogin={handleLogin} />}
            />
            <Route
              path="/"
              element={user
                ? <PatientListPage
                    patients={patients}
                    setPatients={setPatients}
                    status={patientsStatus}
                    onRetry={retryLoading}
                  />
                : <Navigate to="/login" replace />}
            />
            <Route
              path="/patients/:id"
              element={user
                ? <PatientPage
                    diagnoses={diagnoses}
                    diagnosesError={diagnosesError}
                    onRetryDiagnoses={retryLoading}
                    user={user}
                    onPatientUpdated={handlePatientUpdated}
                    onPatientDeleted={handlePatientDeleted}
                  />
                : <Navigate to="/login" replace />}
            />
            <Route
              path="/admin/users"
              element={!user
                ? <Navigate to="/login" replace />
                : user.role === 'admin'
                  // Regular users are sent home; the backend also answers 403 for them.
                  ? <AdminUsersPage currentUser={user} />
                  : <Navigate to="/" replace />}
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Container>
      </Router>
    </div>
  );
};

export default App;
