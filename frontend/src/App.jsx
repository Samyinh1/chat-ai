import { Navigate, Route, Routes, useParams } from 'react-router-dom'
import AppLayout from './layouts/AppLayout.jsx'
import NewChatPage from './pages/NewChatPage.jsx'
import ChatPage from './pages/ChatPage.jsx'

function ChatRoute() {
  const { sessionId } = useParams()
  return <ChatPage key={sessionId} sessionId={sessionId} />
}

export default function App() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route path="/" element={<NewChatPage />} />
        <Route path="/chat/:sessionId" element={<ChatRoute />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}
