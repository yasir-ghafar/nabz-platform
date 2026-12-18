import { Navigate, Route, Routes } from 'react-router'
import CmsLayout from './components/CmsLayout.jsx'
import { getToken } from './session.js'
import Login from './pages/Login.jsx'
import Home from './pages/Home.jsx'
import Users from './pages/Users.jsx'
import UserDetail from './pages/UserDetail.jsx'
import Donors from './pages/Donors.jsx'
import DonorDetail from './pages/DonorDetail.jsx'
import BloodBanks from './pages/BloodBanks.jsx'
import BloodBankDetail from './pages/BloodBankDetail.jsx'

function Private({ children }) {
  if (!getToken()) return <Navigate to="/" replace />
  return <CmsLayout>{children}</CmsLayout>
}

function Fallback() {
  return <Navigate to={getToken() ? '/home' : '/'} replace />
}

function App() {
  return (
    <Routes>
      <Route path="/" element={<Login />} />
      <Route path="/home" element={<Private><Home /></Private>} />
      <Route path="/users" element={<Private><Users /></Private>} />
      <Route path="/users/:id" element={<Private><UserDetail /></Private>} />
      <Route path="/donors" element={<Private><Donors /></Private>} />
      <Route path="/donors/:userId" element={<Private><DonorDetail /></Private>} />
      <Route path="/blood-banks" element={<Private><BloodBanks /></Private>} />
      <Route path="/blood-banks/:id" element={<Private><BloodBankDetail /></Private>} />
      <Route path="*" element={<Fallback />} />
    </Routes>
  )
}

export default App
