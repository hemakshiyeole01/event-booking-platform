import { Route, Routes } from 'react-router-dom';
import Navbar from './components/Navbar';
import ProtectedRoute from './components/ProtectedRoute';
import Admin from './pages/Admin';
import EventDetails from './pages/EventDetails';
import Home from './pages/Home';
import Login from './pages/Login';
import MyBookings from './pages/MyBookings';
import Register from './pages/Register';

export default function App() {
  return (
    <div className="min-h-screen">
      <Navbar />
      <main>
        <Routes>
          {/* Public */}
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />

          {/* Needs a login */}
          <Route element={<ProtectedRoute />}>
            <Route path="/events/:id" element={<EventDetails />} />
            <Route path="/my-bookings" element={<MyBookings />} />
          </Route>

          {/* Needs an admin */}
          <Route element={<ProtectedRoute adminOnly />}>
            <Route path="/admin" element={<Admin />} />
          </Route>

          <Route
            path="*"
            element={<h1 className="container-page py-10 text-2xl font-bold">Page not found</h1>}
          />
        </Routes>
      </main>
    </div>
  );
}