import { Link } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, Text, useWindowDimensions, View } from 'react-native';

import { useTheme } from '@/components/ThemeProvider';
import { Badge, Button, Chip, EmptyState, Field, PriorityBadge } from '@/components/ui';
import { useData } from '@/lib/DataProvider';
import { timeAgo } from '@/lib/format';
import { pressFeedback } from '@/lib/theme';
import { countByStatus, filterTickets, sortTickets } from '@/lib/tickets';
import { isStaff, label, Priority, PRIORITIES, Status, STATUSES } from '@/lib/types';

export default function TicketList() {
  const { tickets, user, profiles } = useData();
  const { c, s, status: statusTone, priority: priorityTone } = useTheme();
  const { width } = useWindowDimensions();
  const compactStats = width < 520;
  const [status, setStatus] = useState<Status | 'all'>('all');
  const [priority, setPriority] = useState<Priority | 'all'>('all');
  const [query, setQuery] = useState('');
  const filtersOn = status !== 'all' || priority !== 'all' || query.trim().length > 0;

  const visible = useMemo(
    () => sortTickets(filterTickets(tickets, status, priority, query)),
    [tickets, status, priority, query],
  );
  const counts = useMemo(() => countByStatus(tickets), [tickets]);
  const nameOf = (id: string | null) => profiles.find((p) => p.id === id)?.full_name ?? 'Unassigned';

  function clearFilters() {
    setStatus('all');
    setPriority('all');
    setQuery('');
  }

  const activeParts = [
    status !== 'all' ? label(status) : null,
    priority !== 'all' ? `${label(priority)} priority` : null,
    query.trim() ? `“${query.trim()}”` : null,
  ].filter(Boolean);

  return (
    <View style={s.screen}>
      <FlatList
        data={visible}
        keyExtractor={(t) => String(t.id)}
        contentContainerStyle={s.content}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <View style={{ gap: 10, marginBottom: 4 }}>
            <Text style={s.muted}>{isStaff(user) ? 'All tickets (technician view)' : 'My tickets'} · {tickets.length} total</Text>
            <View style={s.statsRow}>
              {STATUSES.map((st) => {
                const selected = status === st;
                const tone = statusTone[st];
                return (
                  <Pressable
                    key={st}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    aria-selected={selected}
                    accessibilityLabel={`${counts[st]} ${label(st)}. ${selected ? 'Showing this status. Activate to show every status.' : 'Filter by this status.'}`}
                    onPress={() => setStatus(selected ? 'all' : st)}
                    style={(state) => [
                      s.card,
                      s.stat,
                      compactStats ? { flexBasis: '47%', minWidth: 140 } : null,
                      {
                        borderLeftColor: tone.solid,
                        backgroundColor: selected ? tone.bg : c.card,
                        borderColor: selected ? tone.solid : c.border,
                      },
                      pressFeedback(state, c),
                    ]}>
                    <Text style={s.statValue}>{counts[st]}</Text>
                    <Text style={s.muted}>{label(st)}</Text>
                  </Pressable>
                );
              })}
            </View>
            <Field
              label="Search tickets"
              value={query}
              onChangeText={setQuery}
              placeholder="Title, ticket number, or category"
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="search"
              accessibilityLabel="Search tickets"
            />
            <View style={[s.row, { justifyContent: 'space-between' }]}>
              <Text style={s.muted}>Sorted by priority, then newest.</Text>
              {filtersOn ? (
                <Pressable accessibilityRole="button" accessibilityLabel="Clear filters" onPress={clearFilters}>
                  <Text style={{ color: c.link, fontWeight: '700', fontSize: 13 }}>Clear filters</Text>
                </Pressable>
              ) : null}
            </View>
            <Text style={s.fieldLabel}>Status</Text>
            <View style={s.row}>
              {(['all', ...STATUSES] as const).map((st) => (
                <Chip
                  key={st}
                  text={st}
                  active={status === st}
                  onPress={() => setStatus(st)}
                  tone={st === 'all' ? undefined : statusTone[st]}
                  accessibilityLabel={`Filter status: ${label(st)}`}
                />
              ))}
            </View>
            <Text style={s.fieldLabel}>Priority</Text>
            <View style={s.row}>
              {(['all', ...PRIORITIES] as const).map((p) => (
                <Chip
                  key={p}
                  text={p}
                  active={priority === p}
                  onPress={() => setPriority(p)}
                  tone={p === 'all' ? undefined : priorityTone[p]}
                  accessibilityLabel={`Filter priority: ${label(p)}`}
                />
              ))}
            </View>
            {filtersOn ? (
              <View
                style={[s.card, { paddingVertical: 10, backgroundColor: status !== 'all' ? statusTone[status].bg : c.card, borderColor: status !== 'all' ? statusTone[status].solid : c.border }]}
                accessibilityRole="text"
                accessibilityLiveRegion="polite"
                accessibilityLabel={`Showing ${visible.length} of ${tickets.length} tickets. ${activeParts.join(', ')}.`}>
                <Text style={[s.body, { fontWeight: '700' }]}>
                  Showing {visible.length} of {tickets.length} tickets
                </Text>
                <Text style={s.muted}>{activeParts.join(' · ')}</Text>
              </View>
            ) : null}
          </View>
        }
        ListEmptyComponent={
          filtersOn ? (
            <EmptyState
              title={status !== 'all' ? `No ${label(status)} tickets` : 'No tickets match'}
              body={
                status !== 'all'
                  ? `Nothing in the queue is ${label(status).toLowerCase()}${priority !== 'all' ? ` with ${label(priority).toLowerCase()} priority` : ''}${query.trim() ? ` and matches “${query.trim()}”` : ''}.`
                  : 'Nothing in the queue matches the current search and priority filters.'
              }>
              <Button title="Show all tickets" variant="outline" onPress={clearFilters} accessibilityLabel="Show all tickets" />
            </EmptyState>
          ) : (
            <EmptyState
              title={isStaff(user) ? 'The queue is empty' : 'No tickets yet'}
              body={isStaff(user) ? 'New requests will show up here.' : 'Submit a ticket from the New Ticket tab and it will show up here.'}
            />
          )
        }
        renderItem={({ item: t }) => (
          <Link href={{ pathname: '/ticket/[id]', params: { id: String(t.id) } }} asChild>
            <Pressable
              accessibilityRole="link"
              accessibilityLabel={`Ticket ${t.id}, ${t.title}, ${label(t.status)}, ${label(t.priority)} priority, ${nameOf(t.assignee_id)}`}
              style={(state) => [
                s.card,
                { borderLeftWidth: 4, borderLeftColor: priorityTone[t.priority].solid },
                pressFeedback(state, c),
              ]}>
              <View style={[s.row, { justifyContent: 'space-between' }]}>
                <Text style={s.muted}>#{t.id} · {label(t.category)}</Text>
                <Text style={s.muted}>{timeAgo(t.created_at)}</Text>
              </View>
              <Text style={[s.body, { fontWeight: '600', marginVertical: 6 }]}>{t.title}</Text>
              <View style={[s.row, { justifyContent: 'space-between' }]}>
                <View style={s.row}>
                  <Badge text={t.status} tone={statusTone[t.status]} accessibilityLabel={`Status: ${label(t.status)}`} />
                  <PriorityBadge priority={t.priority} tone={priorityTone[t.priority]} />
                </View>
                <Text style={s.muted}>{nameOf(t.assignee_id)}</Text>
              </View>
            </Pressable>
          </Link>
        )}
      />
    </View>
  );
}
