document.addEventListener('DOMContentLoaded', async () => {
    const params = new URLSearchParams(window.location.search);
    const trainId = params.get('trainId');
    const date = (params.get('date') || '').trim();

    const pageErrorEl = document.getElementById('page-error');
    const layoutEl = document.getElementById('booking-layout');
    const formErrorEl = document.getElementById('form-error');
    const form = document.getElementById('passenger-form');
    const submitBtn = document.getElementById('confirm-booking-btn');

    if (!trainId || !date) {
        RailEase.showAlert(pageErrorEl, 'Missing train selection or journey date. Please search for a train first.');
        return;
    }

    try {
        const res = await fetch(`/api/trains/${encodeURIComponent(trainId)}?date=${encodeURIComponent(date)}`);
        const data = await res.json();

        if (!res.ok) {
            RailEase.showAlert(pageErrorEl, data.error || 'Could not load selected train details.');
            return;
        }

        const train = data.train;
        document.getElementById('summary-train').textContent = `${train.train_name} (#${train.train_number})`;
        document.getElementById('summary-route').textContent = `${train.source} \u2192 ${train.destination}`;
        document.getElementById('summary-date').textContent = RailEase.formatDate(date);
        document.getElementById('summary-timings').textContent = `${RailEase.formatTime(train.departure_time)} - ${RailEase.formatTime(train.arrival_time)}`;
        document.getElementById('summary-seats').textContent = `${train.available_seats} of ${train.total_seats}`;
        document.getElementById('summary-fare').textContent = RailEase.formatCurrency(train.fare);

        const backParams = new URLSearchParams({
            source: train.source,
            destination: train.destination,
            date
        });
        document.getElementById('back-to-search').href = `search.html?${backParams.toString()}`;

        layoutEl.classList.remove('hidden');

        if (Number(train.available_seats) <= 0) {
            submitBtn.disabled = true;
            RailEase.showAlert(formErrorEl, 'No seats are available on this train for the selected date.');
        }
    } catch (err) {
        RailEase.showAlert(pageErrorEl, 'Unable to connect to the server. Please verify the backend is running.');
        return;
    }

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        RailEase.hideAlert(formErrorEl);

        const name = document.getElementById('passenger-name').value.trim();
        const ageRaw = document.getElementById('passenger-age').value.trim();
        const age = Number(ageRaw);
        const gender = document.getElementById('passenger-gender').value;
        const phone = document.getElementById('passenger-phone').value.replace(/[\s-]/g, '');

        if (name.length < 2 || name.length > 100) {
            RailEase.showAlert(formErrorEl, 'Please enter a valid full name (2 to 100 characters).');
            return;
        }
        if (!Number.isInteger(age) || age < 1 || age > 120) {
            RailEase.showAlert(formErrorEl, 'Please enter a valid age between 1 and 120.');
            return;
        }
        if (!['Male', 'Female', 'Other'].includes(gender)) {
            RailEase.showAlert(formErrorEl, 'Please select a gender.');
            return;
        }
        if (!/^\d{10,15}$/.test(phone)) {
            RailEase.showAlert(formErrorEl, 'Please enter a valid 10 to 15 digit phone number.');
            return;
        }

        submitBtn.disabled = true;
        submitBtn.textContent = 'Booking...';

        try {
            const res = await fetch('/api/tickets/book', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    train_id: Number(trainId),
                    journey_date: date,
                    name,
                    age,
                    gender,
                    phone
                })
            });

            const data = await res.json();
            if (!res.ok) {
                RailEase.showAlert(formErrorEl, data.error || 'Booking failed. Please try again.');
                submitBtn.disabled = false;
                submitBtn.textContent = 'Confirm Booking';
                return;
            }

            window.location.href = `confirmation.html?pnr=${encodeURIComponent(data.ticket.pnr)}`;
        } catch (err) {
            RailEase.showAlert(formErrorEl, 'Network error while booking ticket. Please try again.');
            submitBtn.disabled = false;
            submitBtn.textContent = 'Confirm Booking';
        }
    });
});
