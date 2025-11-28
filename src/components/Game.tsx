'use client';

import React, { useEffect, useRef, useState } from 'react';
import Matter from 'matter-js';

const Game = () => {
	const sceneRef = useRef<HTMLDivElement>(null);
	const engineRef = useRef<Matter.Engine | null>(null);
	const renderRef = useRef<Matter.Render | null>(null);
	const runnerRef = useRef<Matter.Runner | null>(null);

	// ゲームの状態
	const [score, setScore] = useState(0);
	const [shots, setShots] = useState(0);
	const [round, setRound] = useState(1);
	const [targetScore, setTargetScore] = useState(100);
	const [maxShots, setMaxShots] = useState(5);
	const [gameState, setGameState] = useState<'menu' | 'playing' | 'aiming' | 'moving' | 'round_end' | 'game_over'>('menu');
	const [upgrades, setUpgrades] = useState<string[]>([]);
	const [showUpgrades, setShowUpgrades] = useState(false);
	const [availableUpgrades, setAvailableUpgrades] = useState<any[]>([]);

	// Persistence State
	const [tickets, setTickets] = useState(0);
	const [highScores, setHighScores] = useState<{ score: number, round: number, date: string }[]>([]);
	const [earnedTickets, setEarnedTickets] = useState(0);
	const [hasSniper, setHasSniper] = useState(false);

	// インタラクション用の参照
	const gameStateRef = useRef<'menu' | 'playing' | 'aiming' | 'moving' | 'round_end' | 'game_over'>('menu');
	const isDragging = useRef(false);
	const dragStart = useRef<{ x: number, y: number } | null>(null);
	const dragCurrent = useRef<{ x: number, y: number } | null>(null); // Track current drag position for visual
	const cueBallRef = useRef<Matter.Body | null>(null);

	// State Ref to avoid stale closures in event listeners
	const stateRef = useRef({
		tickets: 0,
		round: 1,
		score: 0,
		highScores: [] as { score: number, round: number, date: string }[],
		gameParams: {
			scoreMultiplier: 1,
			forceMultiplier: 1,
			cueBallScale: 1,
			ballCount: 15,
			pocketScale: 1,
			pocketAttraction: 0,
			restitution: 0.9,
			orderBonus: false,
		},
		pocketedBalls: [] as number[],
		hasSniper: false
	});

	// Sync state to ref
	useEffect(() => {
		gameStateRef.current = gameState;
		stateRef.current.tickets = tickets;
		stateRef.current.round = round;
		stateRef.current.score = score;
		stateRef.current.highScores = highScores;
		stateRef.current.hasSniper = hasSniper;
	}, [gameState, tickets, round, score, highScores, hasSniper]);

	// Load Persistence
	useEffect(() => {
		const savedTickets = localStorage.getItem('rogue_billiard_tickets');
		if (savedTickets) setTickets(parseInt(savedTickets));

		const savedScores = localStorage.getItem('rogue_billiard_scores');
		if (savedScores) setHighScores(JSON.parse(savedScores));

		const savedSniper = localStorage.getItem('rogue_billiard_sniper');
		if (savedSniper) setHasSniper(savedSniper === 'true');
	}, []);

	// Save Persistence Helper
	const savePersistence = (newTickets: number, newScores: any[], sniper: boolean) => {
		localStorage.setItem('rogue_billiard_tickets', newTickets.toString());
		localStorage.setItem('rogue_billiard_scores', JSON.stringify(newScores));
		localStorage.setItem('rogue_billiard_sniper', sniper.toString());
	};

	// ゲームパラメータの参照 (クロージャ内でアクセスするため)
	const gameParams = useRef({
		scoreMultiplier: 1,
		forceMultiplier: 1,
		cueBallScale: 1,
		ballCount: 15,
		pocketScale: 1,
		pocketAttraction: 0,
		restitution: 0.9,
		orderBonus: false,
	});

	// Sync gameParams to stateRef
	useEffect(() => {
		stateRef.current.gameParams = gameParams.current;
	}, [gameParams.current]);

	// Track pocketed balls for order bonus
	const pocketedBallsRef = useRef<number[]>([]);

	const startGame = () => {
		setGameState('playing');
		setRound(1);
		setScore(0);
		setShots(0);
		setTargetScore(100);
		setMaxShots(5);
		setUpgrades([]);
		gameParams.current = {
			scoreMultiplier: 1,
			forceMultiplier: 1,
			cueBallScale: 1,
			ballCount: 15,
			pocketScale: 1,
			pocketAttraction: 0,
			restitution: 0.9,
			orderBonus: false,
		};
		stateRef.current.gameParams = gameParams.current;
		pocketedBallsRef.current = [];
		resetTable();
	};

	const handleGameOver = () => {
		// Use stateRef to get latest values even if called from closure
		const currentRound = stateRef.current.round;
		const currentTickets = stateRef.current.tickets;
		const currentScore = stateRef.current.score;
		const currentHighScores = stateRef.current.highScores;

		setGameState('game_over');

		// Calculate Tickets
		const earned = Math.max(0, currentRound - 1);
		setEarnedTickets(earned);
		const newTickets = currentTickets + earned;
		setTickets(newTickets);

		// Update Leaderboard
		const newScoreEntry = { score: currentScore, round: currentRound, date: new Date().toLocaleDateString() };
		const newHighScores = [...currentHighScores, newScoreEntry]
			.sort((a, b) => b.score - a.score)
			.slice(0, 5);
		setHighScores(newHighScores);

		savePersistence(newTickets, newHighScores, stateRef.current.hasSniper);
	};

	const generateUpgrades = () => {
		const options = [
			{ id: 'power', name: 'パワーショット', description: 'ショットの威力が50%アップ', apply: () => gameParams.current.forceMultiplier *= 1.5 },
			{ id: 'shots', name: '打数追加', description: 'ラウンドごとの最大打数+3', apply: () => setMaxShots(s => s + 3) },
			{ id: 'score', name: 'スコアブースト', description: 'スコア倍率2倍', apply: () => gameParams.current.scoreMultiplier *= 2 },
			{
				id: 'sniper', name: 'スナイパー', description: '予測線が表示される(永続)', apply: () => {
					setHasSniper(true);
					savePersistence(tickets, highScores, true);
				}
			},
			{
				id: 'big_cue', name: '巨大手玉', description: '手玉が大きくなる', apply: () => {
					gameParams.current.cueBallScale *= 1.5;
					if (cueBallRef.current) {
						Matter.Body.scale(cueBallRef.current, 1.5, 1.5);
					}
				}
			},
			// New Upgrades
			{ id: 'more_balls', name: 'ボール増量', description: 'ボールの数が5個増える', apply: () => gameParams.current.ballCount += 5 },
			{ id: 'big_pockets', name: '巨大ポケット', description: 'ポケットが大きくなる', apply: () => gameParams.current.pocketScale *= 1.5 },
			{ id: 'attraction', name: 'ブラックホール', description: 'ポケットがボールを吸い寄せる', apply: () => gameParams.current.pocketAttraction += 0.0005 },
			{ id: 'bounce', name: 'スーパーバウンド', description: 'ボールの反発力が上がる', apply: () => gameParams.current.restitution = Math.min(1.2, gameParams.current.restitution + 0.1) },
			{ id: 'order', name: 'オーダーボーナス', description: 'ボールを番号順(降順)に落とすとボーナス', apply: () => gameParams.current.orderBonus = true },
		];

		// Filter out Sniper if already owned
		const availableOptions = options.filter(o => o.id !== 'sniper' || !hasSniper);

		// シャッフルして3つ選択
		return availableOptions.sort(() => 0.5 - Math.random()).slice(0, 3);
	};

	const rerollUpgrades = () => {
		if (tickets < 1) return;
		const newTickets = tickets - 1;
		setTickets(newTickets);
		savePersistence(newTickets, highScores, hasSniper);
		setAvailableUpgrades(generateUpgrades());
	};

	const startNextRound = () => {
		setRound(r => r + 1);
		setScore(0);
		setShots(0);
		setTargetScore(t => Math.floor(t * 1.5));
		setGameState('playing');
		setShowUpgrades(false);
		pocketedBallsRef.current = [];
		resetTable();
	};

	const resetTable = () => {
		if (!engineRef.current) return;
		const engine = engineRef.current;
		Matter.World.clear(engine.world, false); // Keep walls? No, clear all except walls maybe
		// Actually easier to clear all and rebuild walls + balls

		// 壁を再追加
		const wallOptions = { isStatic: true, render: { visible: false }, restitution: 0.8, friction: 0.1 };
		let walls = [];

		// Standard Rectangular Table with Gaps for Pockets
		// Top Wall (Split into 2)
		walls.push(Matter.Bodies.rectangle(220, 20, 320, 40, wallOptions)); // Top-Left-ish
		walls.push(Matter.Bodies.rectangle(580, 20, 320, 40, wallOptions)); // Top-Right-ish

		// Bottom Wall (Split into 2)
		walls.push(Matter.Bodies.rectangle(220, 380, 320, 40, wallOptions)); // Bottom-Left-ish
		walls.push(Matter.Bodies.rectangle(580, 380, 320, 40, wallOptions)); // Bottom-Right-ish

		// Left Wall
		walls.push(Matter.Bodies.rectangle(20, 200, 40, 280, wallOptions)); // Left-Mid

		// Right Wall
		walls.push(Matter.Bodies.rectangle(780, 200, 40, 280, wallOptions)); // Right-Mid

		// Corner Segments (Angled to funnel into pockets?)
		// Actually, just leaving gaps is enough if pockets are large enough.
		// Let's adjust gaps.
		// Top-Left Gap: x=0..40 is wall? No.
		// Top Wall 1: x=220, w=320 -> x=60 to 380. Gap at 0-60.
		// Left Wall: y=200, h=280 -> y=60 to 340. Gap at 0-60.
		// So Top-Left corner (0,0 to 60,60) is open.
		Matter.Composite.add(engine.world, walls);

		// Pockets (Sensors)
		const pocketScale = gameParams.current.pocketScale;
		const pocketOptions = { isStatic: true, isSensor: true, render: { visible: false }, label: 'pocket' };
		const pockets = [
			Matter.Bodies.circle(30, 30, 30 * pocketScale, pocketOptions), // Top-Left
			Matter.Bodies.circle(400, 20, 30 * pocketScale, pocketOptions), // Top-Mid
			Matter.Bodies.circle(770, 30, 30 * pocketScale, pocketOptions), // Top-Right
			Matter.Bodies.circle(30, 370, 30 * pocketScale, pocketOptions), // Bottom-Left
			Matter.Bodies.circle(400, 380, 30 * pocketScale, pocketOptions), // Bottom-Mid
			Matter.Bodies.circle(770, 370, 30 * pocketScale, pocketOptions), // Bottom-Right
		];
		Matter.Composite.add(engine.world, pockets);

		// 手玉を再追加
		const cueScale = gameParams.current.cueBallScale;
		const restitution = gameParams.current.restitution;
		const cueBall = Matter.Bodies.circle(200, 200, 14 * cueScale, {
			restitution: restitution,
			friction: 0.005,
			frictionAir: 0.02,
			label: 'cueball',
			render: {
				sprite: {
					texture: '/assets/balls/cue.svg',
					xScale: 0.28 * cueScale,
					yScale: 0.28 * cueScale
				}
			}
		});
		cueBallRef.current = cueBall;
		Matter.Composite.add(engine.world, cueBall);

		// ターゲットボールを再追加
		const balls = [];
		const ballCount = gameParams.current.ballCount;
		for (let i = 1; i <= ballCount; i++) {
			// Use modulo 15 for texture if count > 15
			const textureNum = ((i - 1) % 15) + 1;
			const x = 400 + Math.random() * 300;
			const y = 50 + Math.random() * 300;
			balls.push(Matter.Bodies.circle(x, y, 14, {
				restitution: restitution,
				friction: 0.005,
				frictionAir: 0.02,
				label: `ball-${i}`, // Unique label for logic, but texture repeats
				render: {
					sprite: {
						texture: `/assets/balls/${textureNum}.svg`,
						xScale: 0.28,
						yScale: 0.28
					}
				}
			}));
		}
		Matter.Composite.add(engine.world, balls);
	};

	const handleUpgradeSelect = (upgrade: any) => {
		upgrade.apply();
		setUpgrades(u => [...u, upgrade.id]);
		startNextRound();
	};

	// Force update for aim line rendering
	const [, forceUpdate] = useState({});

	useEffect(() => {
		if (!sceneRef.current) return;

		const Engine = Matter.Engine,
			Render = Matter.Render,
			Runner = Matter.Runner,
			Bodies = Matter.Bodies,
			Composite = Matter.Composite,
			Events = Matter.Events,
			Mouse = Matter.Mouse,
			Vector = Matter.Vector,
			Body = Matter.Body;

		const engine = Engine.create();
		engine.gravity.y = 0;
		engineRef.current = engine;

		const render = Render.create({
			element: sceneRef.current,
			engine: engine,
			options: {
				width: 800,
				height: 400,
				wireframes: false,
				background: 'transparent',
				showAngleIndicator: false,
			},
		});
		renderRef.current = render;

		// 初期設定 (メニュー用の空のテーブル？)
		// resetTable();

		// マウス操作
		const mouse = Mouse.create(render.canvas);

		const handleMouseDown = (e: MouseEvent) => {
			const currentGameState = gameStateRef.current;
			if (currentGameState !== 'playing' && currentGameState !== 'aiming') return;
			if (!cueBallRef.current) return;

			const rect = render.canvas.getBoundingClientRect();
			const mouseX = e.clientX - rect.left;
			const mouseY = e.clientY - rect.top;

			const dist = Vector.magnitude(Vector.sub({ x: mouseX, y: mouseY }, cueBallRef.current.position));

			if (dist < 40) {
				isDragging.current = true;
				dragStart.current = { x: mouseX, y: mouseY };
				dragCurrent.current = { x: mouseX, y: mouseY };
				setGameState('aiming');
			}
		};

		const handleMouseMove = (e: MouseEvent) => {
			if (!isDragging.current || !dragStart.current) return;
			const rect = render.canvas.getBoundingClientRect();
			const mouseX = e.clientX - rect.left;
			const mouseY = e.clientY - rect.top;
			dragCurrent.current = { x: mouseX, y: mouseY };
			forceUpdate({}); // Re-render to show aim line
		};

		const handleMouseUp = (e: MouseEvent) => {
			if (!isDragging.current || !dragStart.current || !cueBallRef.current) return;

			const rect = render.canvas.getBoundingClientRect();
			const mouseX = e.clientX - rect.left;
			const mouseY = e.clientY - rect.top;

			const forceVector = Vector.sub(cueBallRef.current.position, { x: mouseX, y: mouseY });
			const forceMagnitude = Vector.magnitude(forceVector);
			const maxForce = 0.03 * gameParams.current.forceMultiplier;
			const normalizedForce = Vector.normalise(forceVector);
			const appliedForce = Vector.mult(normalizedForce, Math.min(forceMagnitude * 0.0005 * gameParams.current.forceMultiplier, maxForce));

			Body.applyForce(cueBallRef.current, cueBallRef.current.position, appliedForce);

			isDragging.current = false;
			dragStart.current = null;
			dragCurrent.current = null;
			setShots(s => s + 1);
			setGameState('moving');
		};

		render.canvas.addEventListener('mousedown', handleMouseDown);
		window.addEventListener('mousemove', handleMouseMove); // Listen on window
		window.addEventListener('mouseup', handleMouseUp); // Listen on window

		let stoppedFrames = 0;

		Events.on(engine, 'beforeUpdate', () => {
			// Apply Pocket Attraction
			if (gameParams.current.pocketAttraction > 0) {
				const bodies = Composite.allBodies(engine.world);
				const pockets = bodies.filter(b => b.label === 'pocket');
				const balls = bodies.filter(b => b.label.startsWith('ball-') || b.label === 'cueball');

				balls.forEach(ball => {
					pockets.forEach(pocket => {
						const dist = Vector.magnitude(Vector.sub(pocket.position, ball.position));
						if (dist < 100) { // Attraction range
							const force = Vector.mult(Vector.normalise(Vector.sub(pocket.position, ball.position)), gameParams.current.pocketAttraction);
							Body.applyForce(ball, ball.position, force);
						}
					});
				});
			}

			if (gameStateRef.current === 'moving') {
				const allBodies = Composite.allBodies(engine.world);
				const isMoving = allBodies.some(b => b.speed > 0.05 || b.angularSpeed > 0.05); // Lower threshold and check angular speed

				if (!isMoving) {
					stoppedFrames++;
					if (stoppedFrames > 10) { // Require 10 frames of stability
						setGameState(prev => {
							if (prev === 'moving') return 'playing';
							return prev;
						});
						stoppedFrames = 0;
					}
				} else {
					stoppedFrames = 0;
				}
			}
		});

		Events.on(engine, 'collisionStart', (event) => {
			const params = stateRef.current.gameParams;
			const pairs = event.pairs;
			pairs.forEach(pair => {
				const bodyA = pair.bodyA;
				const bodyB = pair.bodyB;

				// Pocket Detection
				if (bodyA.label.startsWith('pocket') || bodyB.label.startsWith('pocket')) {
					const ballBody = bodyA.label.startsWith('ball-') ? bodyA : (bodyB.label.startsWith('ball-') ? bodyB : null);
					const cueBody = bodyA.label === 'cueball' ? bodyA : (bodyB.label === 'cueball' ? bodyB : null);

					if (ballBody) {
						// Remove ball and add score
						Matter.Composite.remove(engine.world, ballBody);

						// Calculate Score
						let points = 100 * params.scoreMultiplier;

						// Order Bonus Logic
						if (params.orderBonus) {
							const ballNum = parseInt(ballBody.label.split('-')[1]);
							const pocketed = pocketedBallsRef.current;
							const lastPocketed = pocketed.length > 0 ? pocketed[pocketed.length - 1] : 100; // 100 as dummy max
							if (ballNum < lastPocketed) {
								points += (500 * params.scoreMultiplier); // Bonus applied with multiplier
							}
							pocketedBallsRef.current.push(ballNum);
						}

						setScore(s => s + points); // Higher score for pocketing
					} else if (cueBody) {
						// Cue ball scratch - Game Over
						// Use stateRef to avoid stale closure
						const currentRound = stateRef.current.round;
						const currentTickets = stateRef.current.tickets;
						const currentScore = stateRef.current.score;
						const currentHighScores = stateRef.current.highScores;
						const currentSniper = stateRef.current.hasSniper;

						setGameState('game_over');
						const earned = Math.max(0, currentRound - 1);
						setEarnedTickets(earned);
						const newTickets = currentTickets + earned;
						setTickets(newTickets);

						const newScoreEntry = { score: currentScore, round: currentRound, date: new Date().toLocaleDateString() };
						const newHighScores = [...currentHighScores, newScoreEntry]
							.sort((a, b) => b.score - a.score)
							.slice(0, 5);
						setHighScores(newHighScores);

						localStorage.setItem('rogue_billiard_tickets', newTickets.toString());
						localStorage.setItem('rogue_billiard_scores', JSON.stringify(newHighScores));
						localStorage.setItem('rogue_billiard_sniper', currentSniper.toString());
					}
				}

				// Ball Collision (optional bonus or sound)
				if ((bodyA.label === 'cueball' && bodyB.label.startsWith('ball-')) ||
					(bodyB.label === 'cueball' && bodyA.label.startsWith('ball-'))) {
					setScore(s => s + (10 * params.scoreMultiplier));
				}
			});
		});

		Render.run(render);
		const runner = Runner.create();
		runnerRef.current = runner;
		Runner.run(runner, engine);

		return () => {
			Render.stop(render);
			Runner.stop(runner);
			if (render.canvas) {
				render.canvas.removeEventListener('mousedown', handleMouseDown);
				window.removeEventListener('mousemove', handleMouseMove);
				window.removeEventListener('mouseup', handleMouseUp);
				render.canvas.remove();
			}
			Matter.World.clear(engine.world, false);
			Matter.Engine.clear(engine);
		};
	}, []);

	// ゲームオーバー/ラウンドクリアの確認
	useEffect(() => {
		if (gameState === 'playing') {
			if (score >= targetScore) {
				setGameState('round_end');
				setAvailableUpgrades(generateUpgrades());
				setShowUpgrades(true);
			} else if (shots >= maxShots) {
				handleGameOver();
			}
		}
	}, [gameState, score, shots, targetScore, maxShots]);

	// Calculate Aim Line
	const getAimLine = () => {
		if (!isDragging.current || !dragStart.current || !dragCurrent.current || !cueBallRef.current) return null;

		const start = cueBallRef.current.position;
		const end = dragCurrent.current;

		// Vector from mouse to ball (force direction)
		const dx = start.x - end.x;
		const dy = start.y - end.y;

		// Sniper Prediction
		let sniperLine = null;
		if (hasSniper) {
			// Raycast
			const rayStart = start;
			const rayEnd = { x: start.x + dx * 10, y: start.y + dy * 10 }; // Long ray

			// Find bodies in path
			if (engineRef.current) {
				const bodies = Matter.Composite.allBodies(engineRef.current.world).filter(b => b.label.startsWith('ball-'));
				const collisions = Matter.Query.ray(bodies, rayStart, rayEnd);

				if (collisions.length > 0) {
					const hit = collisions[0]; // Just take first for now
					const body = hit.bodyA; // The ball

					const impactDir = Matter.Vector.normalise(Matter.Vector.sub(body.position, start));
					const lineEnd = Matter.Vector.add(body.position, Matter.Vector.mult(impactDir, 100));

					sniperLine = (
						<line
							x1={body.position.x}
							y1={body.position.y}
							x2={lineEnd.x}
							y2={lineEnd.y}
							stroke="red"
							strokeWidth="2"
						/>
					);
				}
			}
		}

		return (
			<svg className="absolute inset-0 pointer-events-none" width="800" height="400">
				<line
					x1={start.x}
					y1={start.y}
					x2={start.x + dx}
					y2={start.y + dy}
					stroke="white"
					strokeWidth="2"
					strokeDasharray="5,5"
				/>
				<circle cx={start.x} cy={start.y} r="5" fill="white" />
				{sniperLine}
			</svg>
		);
	};

	return (
		<div className="flex flex-col items-center justify-center min-h-screen bg-gray-900 text-white font-sans">
			<div className="mb-4 flex gap-8 text-xl">
				<div>ラウンド: <span className="font-bold text-yellow-400">{round}</span></div>
				<div>スコア: <span className="font-bold text-green-400">{score}</span> / {targetScore}</div>
				<div>打数: <span className="font-bold text-blue-400">{shots}</span> / {maxShots}</div>
			</div>

			<div className="relative rounded-lg overflow-hidden shadow-2xl" style={{ width: 800, height: 400 }}>
				<img src="/assets/table/table.svg" alt="テーブル" className="absolute inset-0 w-full h-full object-cover pointer-events-none" />
				<div ref={sceneRef} className="absolute inset-0" />

				{gameState === 'aiming' && getAimLine()}

				{gameState === 'aiming' && (
					<div className="absolute top-4 left-4 text-white bg-black/50 px-2 rounded pointer-events-none">狙いを定めて...</div>
				)}

				{/* Overlays */}
				{gameState === 'menu' && (
					<div className="absolute inset-0 bg-black/80 flex flex-col items-center justify-center z-10">
						<h1 className="text-5xl font-bold mb-8 text-green-400">ビリヤード・ローグライク</h1>
						<div className="mb-8 text-xl text-yellow-300">所持チケット: {tickets}枚</div>
						<button
							className="px-8 py-4 bg-green-600 text-white text-xl rounded hover:bg-green-500 transition-colors mb-8"
							onClick={startGame}
						>
							ゲーム開始
						</button>

						<div className="bg-gray-800 p-6 rounded-lg">
							<h3 className="text-2xl font-bold mb-4 text-blue-300">ランキング</h3>
							<ul className="text-left">
								{highScores.length === 0 && <li className="text-gray-500">データなし</li>}
								{highScores.map((s, i) => (
									<li key={i} className="mb-2 border-b border-gray-700 pb-1">
										<span className="font-bold text-yellow-500 w-6 inline-block">{i + 1}.</span>
										<span className="text-white mr-4">{s.score}点</span>
										<span className="text-gray-400 text-sm">R{s.round} ({s.date})</span>
									</li>
								))}
							</ul>
						</div>
					</div>
				)}

				{gameState === 'game_over' && (
					<div className="absolute inset-0 bg-black/80 flex flex-col items-center justify-center z-10">
						<h2 className="text-4xl text-red-500 font-bold mb-4">ゲームオーバー</h2>
						<p className="text-xl mb-2">到達ラウンド: {round}</p>
						<p className="text-xl mb-4">スコア: {score}</p>
						<p className="text-lg text-yellow-300 mb-8">獲得チケット: {earnedTickets}枚</p>

						<button
							className="px-6 py-2 bg-white text-black rounded hover:bg-gray-200 mb-8"
							onClick={startGame}
						>
							もう一度遊ぶ
						</button>

						<div className="bg-gray-800 p-4 rounded-lg w-64">
							<h3 className="text-xl font-bold mb-2 text-blue-300">ランキング</h3>
							<ul className="text-left text-sm">
								{highScores.map((s, i) => (
									<li key={i} className="mb-1 border-b border-gray-700 pb-1">
										<span className="font-bold text-yellow-500 w-6 inline-block">{i + 1}.</span>
										<span className="text-white mr-2">{s.score}</span>
										<span className="text-gray-400">R{s.round}</span>
									</li>
								))}
							</ul>
						</div>
					</div>
				)}

				{showUpgrades && (
					<div className="absolute inset-0 bg-black/90 flex flex-col items-center justify-center z-10 p-4">
						<h2 className="text-3xl text-yellow-400 font-bold mb-2">ラウンドクリア！強化を選択</h2>
						<div className="text-yellow-200 mb-6">所持チケット: {tickets}枚</div>

						<div className="flex gap-4 mb-8">
							{availableUpgrades.map((u, i) => (
								<button
									key={i}
									className="w-48 p-4 bg-gray-800 border border-gray-600 rounded hover:bg-gray-700 flex flex-col items-center text-center transition-colors"
									onClick={() => handleUpgradeSelect(u)}
								>
									<div className="font-bold text-lg mb-2 text-blue-300">{u.name}</div>
									<div className="text-sm text-gray-300">{u.description}</div>
								</button>
							))}
						</div>

						<button
							className={`px-6 py-2 rounded border ${tickets > 0 ? 'bg-blue-600 border-blue-500 hover:bg-blue-500 text-white' : 'bg-gray-700 border-gray-600 text-gray-400 cursor-not-allowed'}`}
							onClick={rerollUpgrades}
							disabled={tickets < 1}
						>
							リロール (チケット1枚消費)
						</button>
					</div>
				)}
			</div>

			<div className="mt-6 text-gray-400">
				<p>手玉をドラッグしてショット。ボールに当ててスコアを稼ごう！</p>
			</div>
		</div>
	);
};

export default Game;
