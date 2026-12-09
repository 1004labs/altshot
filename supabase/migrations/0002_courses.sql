-- Public course facts for the simulator card.
-- Schema plus scorecard numbers. Every number below was copied from a public
-- page (cited on the row). Nothing here is league-private.
-- The site keeps working if this file has not been applied yet.

create table courses (
  id uuid primary key default gen_random_uuid(),
  -- Exact string on weeks.course, weeks.par_course, or skins.course.
  name text not null unique,
  slug text not null unique,
  official_name text,
  location text,
  tee_name text,
  nine_par integer check (nine_par is null or nine_par between 27 and 45),
  nine_yardage integer check (nine_yardage is null or nine_yardage > 0),
  total_par integer check (total_par is null or total_par between 54 and 80),
  total_yardage integer check (total_yardage is null or total_yardage > 0),
  course_rating numeric(4, 1),
  slope integer check (slope is null or slope between 55 and 155),
  rating_note text,
  trackman_name text,
  trackman_url text,
  source_url text,
  source_note text
);

comment on table courses is
  'Public scorecard facts. Matched to the league by the course name on the card.';

create table course_holes (
  course_id uuid not null references courses (id) on delete cascade,
  hole integer not null check (hole between 1 and 18),
  par integer check (par is null or par between 3 and 6),
  yardage integer check (yardage is null or yardage between 50 and 900),
  stroke_index integer check (stroke_index is null or stroke_index between 1 and 18),
  primary key (course_id, hole)
);

alter table courses enable row level security;
alter table course_holes enable row level security;

revoke all on courses, course_holes from anon, authenticated;
grant select on courses, course_holes to anon, authenticated;

create policy courses_public_read on courses
  for select to anon, authenticated using (true);
create policy course_holes_public_read on course_holes
  for select to anon, authenticated using (true);

-- ---------------------------------------------------------------------------
-- Facts. Back nine only: the league plays holes 10–18.
-- ---------------------------------------------------------------------------

insert into courses (
  name, slug, official_name, location, tee_name,
  nine_par, nine_yardage, total_par, total_yardage,
  course_rating, slope, rating_note, trackman_name, trackman_url,
  source_url, source_note
) values
(
  'St. Andrews Old Course',
  'st-andrews-old-course',
  'St Andrews Links, Old Course',
  'St Andrews, Scotland',
  'White',
  36, 3385, 72, 6721,
  72.8, 130,
  'Men''s white tees, 18 holes.',
  'St Andrews Links Old Course',
  'https://support.trackmangolf.com/hc/en-us/articles/39913906600219--Release-Notes-List-of-All-Courses-in-TPS',
  'https://www.offcourse.co/courses/scorecard/st-andrews-links/',
  'Old Course white tees. The St Andrews Links course page does not publish hole yardages; this card is the published Old Course scorecard at Offcourse.'
),
(
  'The Lakes GC',
  'the-lakes-gc',
  'The Lakes Golf Club',
  'Eastlakes, New South Wales, Australia',
  'Black',
  37, 3262, 72, 6286,
  74, 143,
  'Men''s black tees. 74 is the club''s scratch figure, with slope 143, from the club''s course tour. It is not a USGA course rating.',
  'The Lakes GC',
  'https://www.linkedin.com/posts/matthew-giles-b5b152117_home-of-golf-in-australia-golfcomau-activity-7515647889449091072-IItK',
  'https://www.golfnsw.org.au/golf-clubs/the-lakes-golf-club/',
  'Men''s black-tee yardages and par from the Golf NSW card. Scratch and slope from the club''s own course tour.'
),
(
  'Old MacDonald',
  'old-macdonald',
  'Old Macdonald',
  'Bandon, Oregon',
  'Black',
  37, 3868, 71, 6944,
  74.4, 134,
  'Black tees, 18 holes.',
  'Old Macdonald',
  'https://support.trackmangolf.com/hc/en-us/articles/39913906600219--Release-Notes-List-of-All-Courses-in-TPS',
  'https://thegrint.com/golf-courses/us/oregon/bandon-dunes-resort/old-macdonald',
  'Black tees at Bandon Dunes Resort, from The Grint scorecard.'
),
(
  'Bakers Bay',
  'bakers-bay',
  'Baker''s Bay Golf & Ocean Club',
  'Hope Town, Abaco, Bahamas',
  'Blue',
  36, 3669, 72, 7390,
  74.2, 133,
  'Blue tees, 18 holes.',
  'Baker''s Bay',
  'https://support.trackmangolf.com/hc/en-us/articles/39913906600219--Release-Notes-List-of-All-Courses-in-TPS',
  'https://thegrint.com/golf-courses/rest-of-world/bahamas/bakers-bay-golf-and-ocean-club/bakers-bay-golf-and-ocean-club',
  'Blue tees, from The Grint scorecard. Trackman lists the course as Baker''s Bay.'
),
(
  'The Olympic Cub Lakes Course',
  'the-olympic-cub-lakes-course',
  'The Olympic Club, Lake Course',
  'San Francisco, California',
  'Black',
  36, 3527, 71, 7024,
  75.0, 138,
  'Men''s black tees, 18 holes. Rating and slope are the USGA figures. Hole yardages are the GolfPass black-tee card, which totals the same 7,024 yards.',
  'Olympic Club Lake Course',
  'https://support.trackmangolf.com/hc/en-us/articles/39913906600219--Release-Notes-List-of-All-Courses-in-TPS',
  'https://ncrdb.usga.org/courseTeeInfo?CourseID=14252',
  'USGA Course Rating database for rating, slope, par, and length. Hole-by-hole black-tee yardages from GolfPass.'
);

insert into course_holes (course_id, hole, par, yardage, stroke_index)
select c.id, v.hole, v.par, v.yardage, v.stroke_index
from courses c
join (
  values
    -- St Andrews Old Course, white tees, holes 10–18.
    ('st-andrews-old-course', 10, 4, 340, 15),
    ('st-andrews-old-course', 11, 3, 174, 7),
    ('st-andrews-old-course', 12, 4, 316, 3),
    ('st-andrews-old-course', 13, 4, 418, 11),
    ('st-andrews-old-course', 14, 5, 530, 1),
    ('st-andrews-old-course', 15, 4, 414, 9),
    ('st-andrews-old-course', 16, 4, 381, 13),
    ('st-andrews-old-course', 17, 4, 455, 5),
    ('st-andrews-old-course', 18, 4, 357, 17),
    -- The Lakes GC, men's black tees. Stroke index is not on the Golf NSW card.
    ('the-lakes-gc', 10, 4, 314, null::integer),
    ('the-lakes-gc', 11, 5, 528, null::integer),
    ('the-lakes-gc', 12, 4, 409, null::integer),
    ('the-lakes-gc', 13, 4, 288, null::integer),
    ('the-lakes-gc', 14, 5, 502, null::integer),
    ('the-lakes-gc', 15, 3, 180, null::integer),
    ('the-lakes-gc', 16, 4, 396, null::integer),
    ('the-lakes-gc', 17, 5, 454, null::integer),
    ('the-lakes-gc', 18, 3, 191, null::integer),
    -- Old Macdonald, black tees.
    ('old-macdonald', 10, 4, 465, 6),
    ('old-macdonald', 11, 4, 445, 4),
    ('old-macdonald', 12, 3, 237, 16),
    ('old-macdonald', 13, 4, 346, 18),
    ('old-macdonald', 14, 4, 370, 14),
    ('old-macdonald', 15, 5, 535, 12),
    ('old-macdonald', 16, 4, 455, 2),
    ('old-macdonald', 17, 5, 546, 10),
    ('old-macdonald', 18, 4, 469, 8),
    -- Baker's Bay, blue tees.
    ('bakers-bay', 10, 4, 462, 2),
    ('bakers-bay', 11, 5, 592, 6),
    ('bakers-bay', 12, 4, 379, 14),
    ('bakers-bay', 13, 4, 457, 8),
    ('bakers-bay', 14, 4, 338, 16),
    ('bakers-bay', 15, 3, 190, 18),
    ('bakers-bay', 16, 4, 402, 12),
    ('bakers-bay', 17, 3, 223, 10),
    ('bakers-bay', 18, 5, 626, 4),
    -- Olympic Club Lake Course, black tees. The card name in the league is misspelled.
    ('the-olympic-cub-lakes-course', 10, 4, 426, 10),
    ('the-olympic-cub-lakes-course', 11, 4, 442, 4),
    ('the-olympic-cub-lakes-course', 12, 4, 421, 8),
    ('the-olympic-cub-lakes-course', 13, 3, 195, 16),
    ('the-olympic-cub-lakes-course', 14, 4, 428, 6),
    ('the-olympic-cub-lakes-course', 15, 3, 155, 18),
    ('the-olympic-cub-lakes-course', 16, 5, 596, 2),
    ('the-olympic-cub-lakes-course', 17, 5, 515, 14),
    ('the-olympic-cub-lakes-course', 18, 4, 349, 12)
) as v(slug, hole, par, yardage, stroke_index)
  on c.slug = v.slug;
