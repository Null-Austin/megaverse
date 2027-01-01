-- virtual time. task.wait doesn't sleep, it just moves the clock, so a whole round runs in milliseconds

local Scheduler = {}

function Scheduler.new()
	local self = { now = 1000, queue = {}, seq = 0, heartbeats = {}, errors = {} }

	local function resume(thread, ...)
		if coroutine.status(thread) ~= "suspended" then
			return
		end
		local ok, err = coroutine.resume(thread, ...)
		if not ok then
			table.insert(self.errors, debug.traceback(thread, tostring(err)))
		end
	end

	local function push(at, thread, args)
		self.seq += 1
		table.insert(self.queue, { at = at, seq = self.seq, thread = thread, args = args })
	end

	local task = {}
	function task.spawn(f, ...)
		local thread = if type(f) == "thread" then f else coroutine.create(f)
		resume(thread, ...)
		return thread
	end
	function task.delay(seconds, f, ...)
		local thread = coroutine.create(f)
		push(self.now + (seconds or 0), thread, { ... })
		return thread
	end
	function task.defer(f, ...)
		return task.delay(0, f, ...)
	end
	function task.wait(seconds)
		local from = self.now
		push(from + math.max(seconds or 0, 1 / 60), coroutine.running(), {})
		coroutine.yield()
		return self.now - from
	end
	function task.cancel(thread)
		for i = #self.queue, 1, -1 do
			if self.queue[i].thread == thread then
				table.remove(self.queue, i)
			end
		end
	end
	self.task = task

	local function nextDue(limit)
		local best
		for i, item in self.queue do
			if item.at <= limit then
				local other = best and self.queue[best]
				if not other or item.at < other.at or (item.at == other.at and item.seq < other.seq) then
					best = i
				end
			end
		end
		return best
	end

	-- move time on, running everything that comes due and beating the heart 20 times a second
	function self.advance(seconds)
		local finish = self.now + seconds
		local STEP = 0.05
		while self.now < finish - 1e-9 do
			local frame = math.min(finish, self.now + STEP)
			while true do
				local index = nextDue(frame)
				if not index then
					break
				end
				local item = table.remove(self.queue, index)
				self.now = math.max(self.now, item.at)
				resume(item.thread, table.unpack(item.args))
			end
			local dt = frame - self.now
			self.now = frame
			for _, beat in self.heartbeats do
				beat:Fire(math.max(dt, STEP))
			end
		end
	end

	-- run until the condition holds, or give up
	function self.advanceUntil(condition, limit)
		local finish = self.now + (limit or 600)
		while not condition() do
			if self.now >= finish then
				return false
			end
			self.advance(0.25)
		end
		return true
	end

	return self
end

return Scheduler
