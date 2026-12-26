document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('pnr-search-form');
    const pnrInput = document.getElementById('pnr-input');
    const feedbackEl = document.getElementById('booking-feedback');
    const cardEl = document.getElementById('booking-result-card');

    const cancelBtn = document.getElementById('cancel-ticket-btn');
    const cancelConfirmBox = document.getElementById('cancel-confirm-box');
    const confirmCancelBtn = document.getElementById('confirm-cancel-btn');
    const abortCancelBtn = document.getElementById('abort-cancel-btn');
    const printBtn = document.getElementById('print-booking-btn');

    let currentPnr = null;

    async function fetchAndRenderBooking(pnr) {
        RailEase.hideAlert(feedbackEl);
        cardEl.classList.add('hidden');
        cancelConfirmBox.classList.add('hidden');

        try {
            const res = await fetch(`/api/tickets/${encodeURIComponent(pnr)}`);
            const data = await res.json();

            if (!res.ok) {
                RailEase.showAlert(feedbackEl, data.error || `No booking found for PNR ${pnr}.`, 'error');
                return;
            }

            const t = data.ticket;
            currentPnr = t.pnr;

            document.getElementById('bk-pnr').textContent = t.pnr;
            const statusEl = document.getElementById('bk-status');
            statusEl.textContent = t.booking_status;
            statusEl.className = `status-badge ${t.booking_status === 'CONFIRMED' ? 'status-confirmed' : 'status-cancelled'}`;

            document.getElementById('bk-train-number').textContent = `Train #${t.train.train_number}`;
            document.getElementById('bk-train-name').textContent = t.train.train_name;
            document.getElementById('bk-route').textContent = `${t.train.source} \u2192 ${t.train.destination}`;
            document.getElementById('bk-passenger-name').textContent = t.passenger.name;
            document.getElementById('bk-age-gender').textContent = `${t.passenger.age} yrs, ${t.passenger.gender}`;
            document.getElementById('bk-phone').textContent = t.passenger.phone;
            document.getElementById('bk-date').textContent = RailEase.formatDate(t.journey_date);
            document.getElementById('bk-seat').textContent = t.seat_number;
            document.getElementById('bk-timings').textContent = `${RailEase.formatTime(t.train.departure_time)} - ${RailEase.formatTime(t.train.arrival_time)}`;

            if (t.booking_status === 'CONFIRMED') {
                cancelBtn.classList.remove('hidden');
            } else {
                cancelBtn.classList.add('hidden');
            }

            cardEl.classList.remove('hidden');
        } catch (err) {
            RailEase.showAlert(feedbackEl, 'Unable to connect to the server. Please verify the backend is running.', 'error');
        }
    }

    form.addEventListener('submit', (e) => {
        e.preventDefault();
        const pnr = pnrInput.value.trim().toUpperCase();
        if (!pnr) {
            RailEase.showAlert(feedbackEl, 'Please enter a PNR number.', 'error');
            return;
        }
        pnrInput.value = pnr;
        fetchAndRenderBooking(pnr);
    });

    cancelBtn.addEventListener('click', () => {
        cancelBtn.classList.add('hidden');
        cancelConfirmBox.classList.remove('hidden');
    });

    abortCancelBtn.addEventListener('click', () => {
        cancelConfirmBox.classList.add('hidden');
        cancelBtn.classList.remove('hidden');
    });

    confirmCancelBtn.addEventListener('click', async () => {
        if (!currentPnr) return;
        confirmCancelBtn.disabled = true;
        confirmCancelBtn.textContent = 'Cancelling...';

        try {
            const res = await fetch(`/api/tickets/${encodeURIComponent(currentPnr)}/cancel`, {
                method: 'PUT'
            });
            const data = await res.json();

            if (!res.ok) {
                RailEase.showAlert(feedbackEl, data.error || 'Failed to cancel ticket.', 'error');
                confirmCancelBtn.disabled = false;
                confirmCancelBtn.textContent = 'Yes, Cancel Ticket';
                return;
            }

            await fetchAndRenderBooking(currentPnr);
            RailEase.showAlert(
                feedbackEl,
                `Ticket ${currentPnr} has been cancelled. The seat is now available for other passengers.`,
                'success'
            );
        } catch (err) {
            RailEase.showAlert(feedbackEl, 'Network error while cancelling ticket. Please try again.', 'error');
        } finally {
            confirmCancelBtn.disabled = false;
            confirmCancelBtn.textContent = 'Yes, Cancel Ticket';
        }
    });

    printBtn.addEventListener('click', () => {
        window.print();
    });

    // Auto-load if PNR is passed in query string
    const urlPnr = (new URLSearchParams(window.location.search).get('pnr') || '').trim().toUpperCase();
    if (urlPnr) {
        pnrInput.value = urlPnr;
        fetchAndRenderBooking(urlPnr);
    }
});
