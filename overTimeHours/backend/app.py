from flask import Flask, request, jsonify
from flask_cors import CORS
from database import get_db, init_db
from datetime import datetime, timedelta
import math

app = Flask(__name__)
CORS(app)

init_db()

def calc_overtime(start_time, end_time, lunch_duration, lunch_enabled, settings):
    fmt = "%H:%M"
    start = datetime.strptime(start_time, fmt)
    end = datetime.strptime(end_time, fmt)
    if end <= start:
        end += timedelta(days=1)

    total_minutes = (end - start).total_seconds() / 60
    if lunch_enabled:
        total_minutes -= lunch_duration * 60
    work_hours = total_minutes / 60

    raw_overtime = max(work_hours - settings['standard_hours'], 0)
    threshold = settings['overtime_threshold']

    rule = settings['rounding_rule']
    if rule == 'half_hour':
        raw_overtime = math.ceil(raw_overtime * 2) / 2

    overtime = max(raw_overtime - threshold, 0) if threshold > 0 else raw_overtime

    return round(work_hours, 2), round(overtime, 2)

def get_settings():
    db = get_db()
    row = db.execute("SELECT * FROM settings WHERE id = 1").fetchone()
    db.close()
    return dict(row) if row else {
        'standard_hours': 8.0, 'overtime_threshold': 0.5,
        'rounding_rule': 'minute', 'lunch_default': 1.5, 'lunch_enabled': 1
    }

@app.route('/api/records', methods=['GET'])
def get_records():
    start_date = request.args.get('start_date')
    end_date = request.args.get('end_date')
    date = request.args.get('date')
    db = get_db()

    if date:
        row = db.execute("SELECT * FROM records WHERE date = ?", (date,)).fetchone()
        db.close()
        return jsonify(dict(row) if row else None)

    if start_date and end_date:
        rows = db.execute(
            "SELECT * FROM records WHERE date >= ? AND date <= ? ORDER BY date DESC",
            (start_date, end_date)
        ).fetchall()
    else:
        rows = db.execute("SELECT * FROM records ORDER BY date DESC LIMIT 90").fetchall()
    db.close()
    return jsonify([dict(r) for r in rows])

@app.route('/api/records', methods=['POST'])
def create_record():
    data = request.get_json()
    date = data['date']
    start_time = data['start_time']
    end_time = data['end_time']
    lunch_duration = float(data.get('lunch_duration', 1.0))
    lunch_enabled = int(data.get('lunch_enabled', 1))
    note = data.get('note', '')

    settings = get_settings()
    if lunch_enabled and lunch_duration == 0:
        lunch_duration = settings['lunch_default']

    work_hours, overtime_hours = calc_overtime(
        start_time, end_time, lunch_duration, lunch_enabled, settings
    )

    db = get_db()
    existing = db.execute("SELECT id FROM records WHERE date = ?", (date,)).fetchone()
    if existing:
        db.execute('''
            UPDATE records SET start_time=?, end_time=?, lunch_duration=?,
                lunch_enabled=?, note=?, work_hours=?, overtime_hours=?,
                updated_at=datetime('now')
            WHERE date=?
        ''', (start_time, end_time, lunch_duration, lunch_enabled, note,
              work_hours, overtime_hours, date))
        record_id = existing['id']
    else:
        cur = db.execute('''
            INSERT INTO records (date, start_time, end_time, lunch_duration,
                lunch_enabled, note, work_hours, overtime_hours)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        ''', (date, start_time, end_time, lunch_duration, lunch_enabled,
              note, work_hours, overtime_hours))
        record_id = cur.lastrowid
    db.commit()
    row = db.execute("SELECT * FROM records WHERE id = ?", (record_id,)).fetchone()
    db.close()
    return jsonify(dict(row)), 201

@app.route('/api/records/<int:record_id>', methods=['PUT'])
def update_record(record_id):
    data = request.get_json()
    db = get_db()
    fields = []
    values = []
    for key in ['start_time', 'end_time', 'lunch_duration', 'lunch_enabled', 'note']:
        if key in data:
            fields.append(f"{key}=?")
            values.append(data[key])

    if 'start_time' in data or 'end_time' in data or 'lunch_duration' in data or 'lunch_enabled' in data:
        row = db.execute("SELECT * FROM records WHERE id = ?", (record_id,)).fetchone()
        if row:
            settings = get_settings()
            st = data.get('start_time', row['start_time'])
            et = data.get('end_time', row['end_time'])
            ld = float(data.get('lunch_duration', row['lunch_duration']))
            le = int(data.get('lunch_enabled', row['lunch_enabled']))
            wh, oh = calc_overtime(st, et, ld, le, settings)
            fields.append("work_hours=?")
            values.append(wh)
            fields.append("overtime_hours=?")
            values.append(oh)

    fields.append("updated_at=datetime('now')")
    values.append(record_id)
    db.execute(f"UPDATE records SET {', '.join(fields)} WHERE id=?", values)
    db.commit()
    row = db.execute("SELECT * FROM records WHERE id = ?", (record_id,)).fetchone()
    db.close()
    return jsonify(dict(row))

@app.route('/api/records/<int:record_id>', methods=['DELETE'])
def delete_record(record_id):
    db = get_db()
    db.execute("DELETE FROM records WHERE id = ?", (record_id,))
    db.commit()
    db.close()
    return jsonify({'status': 'ok'})

@app.route('/api/stats', methods=['GET'])
def get_stats():
    range_type = request.args.get('range', 'week')
    start_date = request.args.get('start_date')
    end_date = request.args.get('end_date')
    db = get_db()

    today = datetime.now().strftime('%Y-%m-%d')
    if range_type == 'week':
        dt = datetime.now()
        monday = dt - timedelta(days=dt.weekday())
        start_date = monday.strftime('%Y-%m-%d')
        end_date = today
    elif range_type == 'month':
        start_date = datetime.now().strftime('%Y-%m-01')
        end_date = today
    elif not start_date or not end_date:
        start_date = (datetime.now() - timedelta(days=7)).strftime('%Y-%m-%d')
        end_date = today

    rows = db.execute(
        "SELECT * FROM records WHERE date >= ? AND date <= ? ORDER BY date",
        (start_date, end_date)
    ).fetchall()
    records = [dict(r) for r in rows]

    total_overtime = sum(r['overtime_hours'] for r in records)
    count = len(records)
    avg_overtime = round(total_overtime / count, 2) if count > 0 else 0
    longest = max(records, key=lambda r: r['overtime_hours']) if records else None

    # fill missing dates with zero
    all_dates = []
    cur = datetime.strptime(start_date, '%Y-%m-%d')
    end = datetime.strptime(end_date, '%Y-%m-%d')
    while cur <= end:
        all_dates.append(cur.strftime('%Y-%m-%d'))
        cur += timedelta(days=1)

    record_map = {r['date']: r for r in records}
    filled = []
    for d in all_dates:
        if d in record_map:
            filled.append(record_map[d])
        else:
            filled.append({
                'date': d, 'start_time': '', 'end_time': '', 'lunch_duration': 0,
                'lunch_enabled': 0, 'note': '', 'work_hours': 0, 'overtime_hours': 0,
                'has_record': False
            })

    db.close()
    return jsonify({
        'total_overtime': round(total_overtime, 2),
        'avg_overtime': avg_overtime,
        'longest': dict(longest) if longest else None,
        'records': filled,
        'start_date': start_date,
        'end_date': end_date
    })

@app.route('/api/settings', methods=['GET'])
def get_settings_route():
    return jsonify(get_settings())

@app.route('/api/settings', methods=['PUT'])
def update_settings():
    data = request.get_json()
    db = get_db()
    fields = []
    values = []
    for key in ['standard_hours', 'overtime_threshold', 'rounding_rule', 'lunch_default', 'lunch_enabled']:
        if key in data:
            fields.append(f"{key}=?")
            values.append(data[key])
    if fields:
        values.append(1)
        fields.append("updated_at=datetime('now')")
        db.execute(f"UPDATE settings SET {', '.join(fields)} WHERE id=?", values)
        db.commit()
    row = db.execute("SELECT * FROM settings WHERE id = 1").fetchone()
    db.close()
    return jsonify(dict(row))

@app.route('/api/calculate', methods=['POST'])
def calculate():
    data = request.get_json()
    settings = get_settings()
    wh, oh = calc_overtime(
        data['start_time'], data['end_time'],
        float(data.get('lunch_duration', settings['lunch_default'])),
        int(data.get('lunch_enabled', settings['lunch_enabled'])),
        settings
    )
    return jsonify({'work_hours': wh, 'overtime_hours': oh})

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000, debug=True)
