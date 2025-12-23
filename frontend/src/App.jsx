import { useEffect, useState, useRef } from "react";
import { api } from "./api";

function App() {
  const [showId, setShowId] = useState("");
  const [seats, setSeats] = useState([]);
  const [name, setName] = useState("");
  const [selectedSeat, setSelectedSeat] = useState("");
  const [currentBooking, setCurrentBooking] = useState(null);
  const [seatSnapshot, setSeatSnapshot] = useState(null);
  const [status, setStatus] = useState("");

  const seedShow = async () => {
    try {
      const res = await api.post("/seats/seed");
      console.log('seedShow response:', res.data);
      setShowId(res.data.showId);
      setStatus("");
      setCurrentBooking(null);
      await loadSeats();
    } catch (error) {
      console.error("Error seeding show:", error);
      alert("Error creating show and seats");
    }
  };

  const loadSeats = async () => {
    if (!showId) return;
    try {
      const res = await api.get(`/seats?showId=${showId}`);
      console.log('loadSeats response:', res.data);
      setSeats(res.data);
      
      if (selectedSeat) {
        await loadSeatSnapshot();
      }
    } catch (error) {
      console.error("Error loading seats:", error);
    }
  };

  const loadSeatSnapshot = async () => {
    if (!showId || !selectedSeat) return;
    try {
      const res = await api.get(`/seats/snapshot?showId=${showId}&seatId=${selectedSeat}`);
      console.log('loadSeatSnapshot response:', res.data);
      setSeatSnapshot(res.data);
    } catch (error) {
      console.error("Error loading seat snapshot:", error);
    }
  };

  const formatDate = (iso) => {
    if (!iso) return "—";
    try {
      return new Date(iso).toLocaleString();
    } catch (e) {
      return iso;
    }
  };

  const holdSeat = async () => {
    if (!name || !selectedSeat || !showId) {
      alert("Please enter name, select seat, and ensure show ID is set");
      return;
    }
    try {
      const res = await api.post("/seats/hold", {
        showId,
        seatId: selectedSeat,
        name
      });
      setCurrentBooking({
        bookingId: res.data.bookingId,
        heldBy: name,
        status: "HELD"
      });
      setStatus("HELD");
      await loadSeats();
      await loadSeatSnapshot();
    } catch (error) {
      console.error("Error holding seat:", error);
      alert(error.response?.data?.error || "Error holding seat");
    }
  };

  const confirmSeat = async () => {
    if (!currentBooking?.bookingId) {
      alert("No active booking to confirm");
      return;
    }
    try {
      await api.post("/seats/confirm", {
        bookingId: currentBooking.bookingId
      });
      setStatus("CONFIRMED");
      setCurrentBooking(null);
      await loadSeats();
      await loadSeatSnapshot();
    } catch (error) {
      console.error("Error confirming seat:", error);
      alert(error.response?.data?.error || "Error confirming booking");
    }
  };

  const cancelHold = async () => {
    if (!showId || !selectedSeat) {
      alert("Please select a seat");
      return;
    }
    try {
      await api.post("/seats/cancel", {
        showId,
        seatId: selectedSeat
      });
      setStatus("");
      setCurrentBooking(null);
      await loadSeats();
      await loadSeatSnapshot();
    } catch (error) {
      console.error("Error cancelling hold:", error);
      alert(error.response?.data?.error || "Error cancelling hold");
    }
  };

  useEffect(() => {
    if (showId) {
      loadSeats();
    }
  }, [showId]);

  // Socket.IO setup (real-time updates)
  const socketRef = useRef(null);

  useEffect(() => {
    // Connect once (try dynamic import first, fall back to global `io` from CDN)
    // Use global `io` from CDN (vite may try to resolve dynamic imports during transform)
    if (!window.io) {
      console.error('Socket.IO client not available. Install socket.io-client or add CDN script to index.html');
      return;
    }

    const socket = window.io('http://localhost:5000');
    socketRef.current = socket;

    socketRef.current.on("connect", () => {
      console.log("🔌 Connected to socket", socketRef.current.id);
    });

    // When a single seat is updated, update local state
    socketRef.current.on("seatUpdated", (payload) => {
      // Update seats array
      setSeats(prev => prev.map(s => {
        if (s.seatId === payload.seatId) {
          return {
            ...s,
            status: payload.status || s.status,
            heldBy: payload.heldBy !== undefined ? payload.heldBy : s.heldBy,
            holdId: payload.holdId !== undefined ? payload.holdId : s.holdId,
            holdExpiresAt: payload.holdExpiresAt !== undefined ? payload.holdExpiresAt : s.holdExpiresAt,
            bookedBy: payload.bookedBy !== undefined ? payload.bookedBy : s.bookedBy,
            bookingId: payload.bookingId !== undefined ? payload.bookingId : s.bookingId
          };
        }
        return s;
      }));

      // If snapshot is open for same seat, update it
      if (selectedSeat === payload.seatId) {
        setSeatSnapshot(prev => ({
          ...(prev || {}),
          status: payload.status || prev?.status,
          heldBy: payload.heldBy !== undefined ? payload.heldBy : prev?.heldBy,
          holdExpiresAt: payload.holdExpiresAt !== undefined ? payload.holdExpiresAt : prev?.holdExpiresAt,
          bookedBy: payload.bookedBy !== undefined ? payload.bookedBy : prev?.bookedBy,
          bookedAt: payload.bookedAt !== undefined ? payload.bookedAt : prev?.bookedAt,
          bookingId: payload.bookingId || prev?.bookingId
        }));
      }
    });

    socketRef.current.on("seatsExpired", ({ showId: sid }) => {
      // Refresh seats when holds expire
      if (sid === showId) loadSeats();
    });

    return () => {
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
    };
  }, []);

  // Join a show room when showId changes
  useEffect(() => {
    if (!showId || !socketRef.current) return;
    socketRef.current.emit("join", { showId });
    // Load seats for the joined show
    loadSeats();
  }, [showId]);

  useEffect(() => {
    if (selectedSeat && showId) {
      loadSeatSnapshot();
      // Check if this seat has a current booking
      const seat = seats.find(s => s.seatId === selectedSeat);
      if (seat?.status === "HELD") {
        // Check if this seat is held by the current user
        if (seat.heldBy === name && seat.bookingId) {
          setCurrentBooking({
            bookingId: seat.bookingId,
            heldBy: seat.heldBy,
            status: "HELD"
          });
          setStatus("HELD");
        } else {
          setCurrentBooking(null);
          setStatus(seat.heldBy && seat.heldBy !== name ? "PENDING" : seat.status);
        }
      } else {
        setCurrentBooking(null);
        setStatus(seat?.status || "");
      }
    }
  }, [selectedSeat, seats, name, showId]);

  return (
    <div style={{ padding: 20, fontFamily: "system-ui, sans-serif", backgroundColor: "#ffffff", color: "#000000", minHeight: "100vh" }}>
      <h1 style={{ color: "#000000" }}>Book My Show</h1>

      <div style={{ marginBottom: 20 }}>
        <button 
          onClick={seedShow}
          style={{ marginRight: 10, padding: "8px 16px", backgroundColor: "#171717ff", color: "white", border: "none", borderRadius: 4, cursor: "pointer" }}
        >
          Seed Show + 30 Seats
        </button>
        <button 
          onClick={loadSeats}
          style={{ padding: "8px 16px", backgroundColor: "#0b0c0cff", color: "white", border: "none", borderRadius: 4, cursor: "pointer" }}
        >
          Refresh Seats
        </button>
      </div>

      <div style={{ marginBottom: 15 }}>
        <label style={{ display: "block", marginBottom: 5, fontWeight: "bold", color: "#fb0707ff" }}>Show ID:</label>
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <input
            type="text"
            value={showId}
            onChange={e => setShowId(e.target.value)}
            placeholder="Show ID will be generated when you seed"
            style={{ width: "360px", padding: "8px", fontSize: "14px", border: "1px solid #883737ff", borderRadius: 4 }}
          />
          <button
            onClick={() => {
              if (!showId) return alert('No showId to copy');
              try {
                navigator.clipboard.writeText(showId);
                alert('Show ID copied to clipboard');
              } catch (e) {
                alert('Unable to copy');
              }
            }}
            style={{ padding: "8px 12px", borderRadius: 4, cursor: "pointer" }}
          >
            Copy
          </button>
          <button
            onClick={() => loadSeats()}
            style={{ padding: "8px 12px", borderRadius: 4, cursor: "pointer" }}
          >
            Connect
          </button>
        </div>
      </div>

      <div style={{ marginBottom: 15 }}>
        <label style={{ display: "block", marginBottom: 5, fontWeight: "bold", color: "#f80909ff" }}>Seat Selector:</label>
        <select 
          value={selectedSeat}
          onChange={e => setSelectedSeat(e.target.value)}
          style={{ padding: "8px", fontSize: "14px", border: "1px solid #fa0a0aff", borderRadius: 4, minWidth: "150px" }}
        >
          <option value="">Select Seat</option>
          {seats.map(s => (
            <option key={s.seatId} value={s.seatId}>
              {s.seatId}
            </option>
          ))}
        </select>
      </div>

      <div style={{ marginBottom: 15 }}>
        <label style={{ display: "block", marginBottom: 5, fontWeight: "bold", color: "#f50505ff" }}>Name:</label>
        <input
          type="text"
          placeholder="Enter your name"
          value={name}
          onChange={e => setName(e.target.value)}
          style={{ padding: "8px", fontSize: "14px", border: "1px solid #fb0606ff", borderRadius: 4, minWidth: "200px" }}
        />
      </div>

      <div style={{ marginBottom: 20 }}>
        <button 
          onClick={holdSeat}
          style={{ marginRight: 10, padding: "8px 16px", backgroundColor: "#7e228eff", color: "white", border: "none", borderRadius: 4, cursor: "pointer" }}
        >
          Checkout (Hold Seat)
        </button>
        <button 
          onClick={confirmSeat}
          style={{ marginRight: 10, padding: "8px 16px", backgroundColor: "#55650eff", color: "white", border: "none", borderRadius: 4, cursor: "pointer" }}
        >
          Confirm (mock payment)
        </button>
        <button 
          onClick={cancelHold}
          style={{ padding: "8px 16px", backgroundColor: "#11d2f9ff", color: "white", border: "none", borderRadius: 4, cursor: "pointer" }}
        >
          Cancel Hold
        </button>
      </div>

      {status && (
        <div style={{ marginBottom: 20, padding: "15px", backgroundColor: "#f5f5f5", borderRadius: 4, border: "1px solid #ddd", color: "#000000" }}>
          <div style={{ marginBottom: 5, color: "#000000" }}>
            <strong style={{ color: "#000000" }}>
              Status: {status === 'PENDING' && seatSnapshot?.heldBy ? `PENDING (${seatSnapshot.heldBy})` : status}
            </strong> {status === "HELD" && <span style={{ color: "green" }}>✓</span>}
          </div>
          {currentBooking?.bookingId && (
            <>
              <div style={{ color: "#000000" }}>bookingId={currentBooking.bookingId}</div>
              <div style={{ color: "#000000" }}>bookingId: {currentBooking.bookingId}</div>
              {currentBooking.heldBy && <div style={{ color: "#000000" }}>held by: {currentBooking.heldBy}</div>}
            </>
          )}
        </div>
      )}

      {seatSnapshot && (
        <div style={{ marginBottom: 20 }}>
          <h3 style={{ color: "#000000" }}>Seat Snapshot</h3>
          <div style={{
            backgroundColor: "#f5f5f5",
            padding: "15px",
            borderRadius: 4,
            border: "1px solid #ddd",
            color: "#000000"
          }}>
            <div style={{ display: "grid", gridTemplateColumns: "150px 1fr", gap: 8, fontSize: 13 }}>
              <div style={{ fontWeight: "bold" }}>Seat ID:</div>
              <div>{seatSnapshot.seatId}</div>

              <div style={{ fontWeight: "bold" }}>Status:</div>
              <div>{seatSnapshot.status}</div>

              {seatSnapshot.status === "HELD" && (
                <>
                  <div style={{ fontWeight: "bold" }}>Held By:</div>
                  <div>{seatSnapshot.heldBy || "—"}</div>
                </>
              )}

              <div style={{ fontWeight: "bold" }}>Booked By:</div>
              <div>{seatSnapshot.bookedBy || "—"}</div>

              <div style={{ fontWeight: "bold" }}>Booked At:</div>
              <div>{formatDate(seatSnapshot.bookedAt)}</div>

              <div style={{ fontWeight: "bold" }}>Hold Expires At:</div>
              <div>{formatDate(seatSnapshot.holdExpiresAt)}</div>

              <div style={{ fontWeight: "bold" }}>Booking / Hold Id:</div>
              <div>{seatSnapshot.bookingId || seatSnapshot.holdId || "—"}</div>

              <div style={{ fontWeight: "bold" }}>Raw JSON:</div>
              <div style={{ fontFamily: "monospace", fontSize: 12, whiteSpace: "pre-wrap", overflow: "auto" }}>{JSON.stringify(seatSnapshot, null, 2)}</div>
            </div>
          </div>
        </div>
      )}

      <h3 style={{ color: "#000000" }}>All Seats</h3>
      <div style={{
        display: "grid",
        gridTemplateColumns: "repeat(10, 80px)",
        gap: 8,
        marginTop: 10
      }}>
        {seats.map(seat => (
          <button
            key={seat.seatId}
            onClick={() => setSelectedSeat(seat.seatId)}
            style={{
              padding: "10px 5px",
              border: "1px solid #ccc",
              borderRadius: 4,
              cursor: "pointer",
              fontSize: "12px",
              backgroundColor:
                seat.status === "AVAILABLE"
                  ? "#d4f8d4"
                  : seat.status === "HELD"
                  ? "#fff3cd"
                  : "#f8d7da",
              color: seat.status === "BOOKED" ? "#721c24" : "#000",
              fontWeight: selectedSeat === seat.seatId ? "bold" : "normal",
              borderWidth: selectedSeat === seat.seatId ? 3 : 1
            }}
          >
            <div style={{ fontWeight: "bold" }}>{seat.seatId}</div>
            <div style={{ fontSize: "10px" }}>
              {seat.status === "HELD" && seat.heldBy && seat.heldBy !== name
                ? `PENDING (${seat.heldBy})`
                : seat.status === "BOOKED" && seat.bookedBy
                ? `BOOKED (${seat.bookedBy})`
                : seat.status}
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

export default App;
