import React from 'react';

const DOW_ORDER = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];
const JS_TO_DOW = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

function timeToMins(t) {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
}

function AttendanceSection({
  actionLoading,
  onAttendance,
  contentLoading,
  attendanceMonth,
  onAttendanceMonthChange,
  records,
  schedules,
  AttendanceCalendar,
  LegendItem,
  translateAttendanceStatus,
  filteredSchedules,
  translateDayOfWeek,
}) {
  const now = new Date();
  const todayStr = now.toISOString().slice(0, 10);
  const todayDow = JS_TO_DOW[now.getDay()];
  const currentMins = now.getHours() * 60 + now.getMinutes();

  const alreadyToday = records.some((r) => r.attendanceDate === todayStr);

  const onlineSchedules = (schedules || []).filter((s) => s.classType === 'online');
  const todayOnline = onlineSchedules.filter((s) => s.dayOfWeek === todayDow);

  const activeSchedule = todayOnline.find(
    (s) => currentMins >= timeToMins(s.startTime) && currentMins <= timeToMins(s.endTime)
  );

  const nextToday = todayOnline
    .filter((s) => timeToMins(s.startTime) > currentMins)
    .sort((a, b) => timeToMins(a.startTime) - timeToMins(b.startTime))[0];

  const nextWeekSchedule = (() => {
    const todayIdx = DOW_ORDER.indexOf(todayDow);
    for (let offset = 1; offset <= 7; offset++) {
      const dow = DOW_ORDER[(todayIdx + offset) % 7];
      const match = onlineSchedules
        .filter((s) => s.dayOfWeek === dow)
        .sort((a, b) => timeToMins(a.startTime) - timeToMins(b.startTime))[0];
      if (match) return match;
    }
    return null;
  })();

  const canAttend = !!activeSchedule && !alreadyToday;

  const getBanner = () => {
    if (alreadyToday) {
      return { text: '오늘 출석이 완료되었습니다.', bg: '#dcfce7', border: '#86efac', color: '#166534' };
    }
    if (activeSchedule) {
      return {
        text: `지금 출석 가능합니다. (${activeSchedule.courseName} · ${activeSchedule.startTime} ~ ${activeSchedule.endTime})`,
        bg: '#dbeafe', border: '#93c5fd', color: '#1d4ed8',
      };
    }
    if (nextToday) {
      const minsUntil = timeToMins(nextToday.startTime) - currentMins;
      const h = Math.floor(minsUntil / 60);
      const m = minsUntil % 60;
      const timeStr = h > 0 ? `${h}시간 ${m}분 후` : `${m}분 후`;
      return {
        text: `오늘 출석 시간: ${nextToday.startTime} ~ ${nextToday.endTime} (${timeStr})`,
        bg: '#fef3c7', border: '#fbbf24', color: '#92400e',
      };
    }
    if (nextWeekSchedule) {
      return {
        text: `오늘 출석 수업이 없습니다. 다음 출석: ${translateDayOfWeek(nextWeekSchedule.dayOfWeek)} ${nextWeekSchedule.startTime}`,
        bg: '#fef3c7', border: '#fbbf24', color: '#92400e',
      };
    }
    if (onlineSchedules.length === 0) {
      return { text: '등록된 온라인 수업이 없습니다.', bg: '#f1f5f9', border: '#cbd5e1', color: '#64748b' };
    }
    return null;
  };

  const banner = getBanner();

  const scheduleByDay = DOW_ORDER.reduce((acc, dow) => {
    const daySchedules = onlineSchedules.filter((s) => s.dayOfWeek === dow);
    if (daySchedules.length > 0) acc[dow] = daySchedules;
    return acc;
  }, {});

  return (
    <>
      <div className="dashboard-card">
        <h3 className="section-heading">출석 체크</h3>
        <p className="muted-text" style={{ marginBottom: '20px' }}>
          수업 시간 중에만 출석 체크가 가능합니다.
        </p>
        {banner && (
          <div style={{
            padding: '10px 14px',
            marginBottom: '16px',
            borderRadius: '10px',
            background: banner.bg,
            border: `1px solid ${banner.border}`,
            color: banner.color,
            fontSize: '14px',
            fontWeight: 600,
          }}>
            {banner.text}
          </div>
        )}
        <button
          type="button"
          className="legacy-login-button"
          onClick={onAttendance}
          disabled={actionLoading || !canAttend}
          style={{ minWidth: '120px' }}
        >
          {actionLoading ? '처리 중...' : alreadyToday ? '✓ 출석 완료' : '✓ 출석 체크'}
        </button>

        {Object.keys(scheduleByDay).length > 0 && (
          <div style={{ marginTop: '24px' }}>
            <h4 style={{ fontSize: '13px', fontWeight: 700, color: '#94a3b8', marginBottom: '10px', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
              주간 출석 가능 시간
            </h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {DOW_ORDER.filter((dow) => scheduleByDay[dow]).map((dow) => {
                const isToday = dow === todayDow;
                const hasActive = isToday && !!activeSchedule;
                return (
                  <div
                    key={dow}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '12px',
                      padding: '9px 14px',
                      borderRadius: '10px',
                      background: isToday ? 'rgba(108,99,255,0.07)' : 'rgba(0,0,0,0.02)',
                      border: `1px solid ${isToday ? 'rgba(108,99,255,0.2)' : 'rgba(0,0,0,0.06)'}`,
                    }}
                  >
                    <span style={{
                      fontSize: '13px', fontWeight: 700, minWidth: '28px',
                      color: isToday ? '#6c63ff' : '#94a3b8',
                    }}>
                      {translateDayOfWeek(dow)}
                    </span>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', flex: 1 }}>
                      {scheduleByDay[dow].map((s, i) => (
                        <span key={i} style={{ fontSize: '13px', color: '#1a1740', fontWeight: isToday ? 600 : 400 }}>
                          {s.courseName} · {s.startTime} ~ {s.endTime}
                        </span>
                      ))}
                    </div>
                    {hasActive && (
                      <span style={{
                        fontSize: '11px', fontWeight: 700, color: '#1d4ed8',
                        background: '#dbeafe', padding: '2px 8px', borderRadius: '6px', whiteSpace: 'nowrap',
                      }}>
                        진행 중
                      </span>
                    )}
                    {isToday && !hasActive && nextToday && nextToday.dayOfWeek === dow && (
                      <span style={{
                        fontSize: '11px', fontWeight: 600, color: '#92400e',
                        background: '#fef3c7', padding: '2px 8px', borderRadius: '6px', whiteSpace: 'nowrap',
                      }}>
                        대기 중
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      <div className="dashboard-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '16px', marginBottom: '20px', flexWrap: 'wrap' }}>
          <h3 className="section-heading" style={{ marginBottom: 0 }}>출석 달력</h3>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button type="button" className="ghost-button" style={{ padding: '7px 14px', fontSize: '13px' }} onClick={() => onAttendanceMonthChange(-1)}>
              ← 이전
            </button>
            <div style={{
              minWidth: '110px',
              textAlign: 'center',
              fontWeight: 700,
              fontSize: '15px',
              color: '#1a1740',
              background: 'linear-gradient(135deg, rgba(108,99,255,0.08), rgba(167,139,250,0.08))',
              border: '1px solid rgba(108,99,255,0.15)',
              borderRadius: '10px',
              padding: '7px 12px'
            }}>
              {attendanceMonth.year}.{String(attendanceMonth.month).padStart(2, '0')}
            </div>
            <button type="button" className="ghost-button" style={{ padding: '7px 14px', fontSize: '13px' }} onClick={() => onAttendanceMonthChange(1)}>
              다음 →
            </button>
          </div>
        </div>
        {contentLoading ? (
          <p className="muted-text">불러오는 중...</p>
        ) : (
          <>
            <AttendanceCalendar
              year={attendanceMonth.year}
              month={attendanceMonth.month}
              records={records}
            />

            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', margin: '16px 0 20px' }}>
              <LegendItem color="#dcfce7" border="#86efac" label="출석" />
              <LegendItem color="#fef3c7" border="#fbbf24" label="지각" />
              <LegendItem color="#fee2e2" border="#fca5a5" label="결석" />
            </div>

            <h4 style={{ margin: '0 0 14px', fontSize: '16px', fontWeight: 700, color: '#1a1740' }}>이번 달 출석 목록</h4>
            {records.length === 0 ? (
              <p className="muted-text">이번 달 기록이 아직 없습니다.</p>
            ) : (
              <table className="soft-table">
                <thead>
                  <tr>
                    <th>날짜</th>
                    <th>시간</th>
                    <th>상태</th>
                  </tr>
                </thead>
                <tbody>
                  {records.map((record) => (
                    <tr key={`${record.id}-${record.attendanceDate}`}>
                      <td style={{ fontWeight: 600 }}>{record.attendanceDate}</td>
                      <td style={{ color: '#64748b' }}>{record.checkedInAt || record.timestamp}</td>
                      <td><span className="status-pill">{translateAttendanceStatus(record.status)}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </>
        )}
      </div>

      <div className="dashboard-card">
        <h3 className="section-heading">내 시간표</h3>
        <p className="muted-text" style={{ marginBottom: '18px' }}>
          현재 수강 중인 강의 시간표입니다.
        </p>
        {filteredSchedules.length === 0 ? (
          <p className="muted-text">등록된 시간표가 없습니다.</p>
        ) : (
          <div style={{ display: 'grid', gap: '12px' }}>
            {filteredSchedules.map((schedule, index) => (
              <div
                key={`${schedule.courseId}-${schedule.dayOfWeek}-${index}-card`}
                style={{
                  padding: '18px 20px',
                  border: '1px solid rgba(108,99,255,0.12)',
                  borderRadius: '16px',
                  background: 'linear-gradient(135deg, rgba(255,255,255,0.9), rgba(248,250,255,0.9))',
                  boxShadow: '0 2px 10px rgba(108,99,255,0.06)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '16px',
                  flexWrap: 'wrap',
                }}
              >
                <div>
                  <div style={{ fontSize: '12px', color: '#7c6df7', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '5px' }}>
                    {translateDayOfWeek(schedule.dayOfWeek)} · {schedule.classType === 'offline' ? '오프라인' : '온라인'}
                  </div>
                  <div style={{ fontSize: '17px', fontWeight: 800, color: '#1a1740', marginBottom: '4px' }}>{schedule.courseName}</div>
                  <div style={{ fontSize: '14px', color: '#64748b', fontWeight: 500 }}>{schedule.startTime} – {schedule.endTime}</div>
                </div>
                <span className="status-pill" style={
                  schedule.classType === 'offline'
                    ? { background: 'linear-gradient(135deg, #fef3c7, #fde68a)', color: '#92400e' }
                    : { background: 'linear-gradient(135deg, #dbeafe, #bfdbfe)', color: '#1d4ed8' }
                }>
                  {schedule.classType === 'offline' ? '🏫 오프라인' : '💻 온라인'}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}

export default AttendanceSection;
